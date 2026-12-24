// STARFALL 1976: blue terrazzo board under a night sky. Constellations, a compass rose behind the silver dish.
import { antiqueBoard, splash } from './antique.mjs';
import { Doc, BW, BH, bx, by, BPX, rect, rrect, circle, ellipse, stroke, path, at, text, speckle, star, twinkles, line, SERIF, hexA, sunburst, freeSpot, up, files } from './lib.mjs';

const NAVY = '#101a3c', BLUE = '#2f5fd0', GOLD = '#f0c24a', PALE = '#e9eefc';
const compass = (R, o = '') => `<g ${o}>${up(0.5, star(0, 0, R * 0.62, R * 0.16, 4, '#b8862a', '', -Math.PI / 4))}${up(0.65, star(0, 0, R, R * 0.2, 4, GOLD))}${up(0.9, [0, 1, 2, 3].map(i => `<g transform="rotate(${i * 90})">${path(`M0,0 L0,${-R} L${R * 0.14},${-R * 0.14}Z`, '#fff1b8')}</g>`))}${up(1, circle(0, 0, R * 0.12, NAVY, `stroke="${GOLD}" stroke-width="${R * 0.04}"`))}</g>`;
export default (m, L) => {
  const doc = antiqueBoard(m, L, { seed: 1976, sheet: '#16224c', field: '#3a66c8', ring: '#c9cfdd', pinstripe: 'rgba(255,255,255,.3)', title: 'STARFALL', ink: GOLD, band: '#1d3a8c', dark: true, varnish: '#060b1e', age: 0.7,
    cards: [['THE SILVER DISH', 'Drop a ball past the north star into the dish. It circles, then falls through one of six holes.'], ['A WISH GRANTED', 'The gold-ringed hole pays three rounds, 15 balls for every one in. Any other hole opens the brass catchers.']] },
  ({ doc, r, X, Y }) => {
    let s = '';
    // terrazzo: chips of pale blue, white, navy and a little gold
    s += splash(r, bx(-4), by(-11), 480, '#2a4fb0', 13, `opacity=".8" ${doc.blur(8)}`) + splash(r, bx(8), by(13), 360, '#5f8ae8', 12, `opacity=".6" ${doc.blur(8)}`);
    s += speckle(r, 2600, ['#dfe8ff', '#ffffff', '#9fb8f2', '#1c3a94', '#16224c', '#f0c24a'], BW, BH, 2, 8);
    // the dish's surround: a compass rose with degree ticks
    const B = L.decor.find(d => d.type === 'bowl'), cx = bx(B.x), cy = by(B.y), R0 = (B.r + 3.6) * BPX;
    s += up(-0.4, circle(cx, cy, R0 + 34, NAVY, 'opacity=".88"')) + up(0.8, circle(cx, cy, R0 + 34, 'none', `stroke="${GOLD}" stroke-width="5"`)) + up(0.4, circle(cx, cy, R0 - 8, 'none', `stroke="${GOLD}" stroke-width="2"`));
    for (let i = 0; i < 72; i++) { const a = i * 5 * Math.PI / 180, q = i % 6 ? 12 : 26; s += up(0.5, line(cx + Math.cos(a) * (R0 + 30), cy + Math.sin(a) * (R0 + 30), cx + Math.cos(a) * (R0 + 30 - q), cy + Math.sin(a) * (R0 + 30 - q), GOLD, i % 6 ? 2 : 4)); }
    s += at(cx, cy, 0, 1, compass(R0 - 14, 'opacity=".95"'));
    for (const [t, a] of [['N', -90], ['E', 0], ['S', 90], ['W', 180]]) s += up(0.9, text(t, cx + Math.cos(a * Math.PI / 180) * (R0 + 62), cy + Math.sin(a * Math.PI / 180) * (R0 + 62), 34, GOLD, { font: SERIF }));
    // constellations
    const con = (pts, links) => links.map(([a, b]) => line(bx(pts[a][0]), by(pts[a][1]), bx(pts[b][0]), by(pts[b][1]), '#fff6d0', 2.5, 'opacity=".7" stroke-dasharray="2 7"')).join('') + up(0.7, pts.map(([x, y, q = 9]) => star(bx(x), by(y), q, q * 0.36, 4, '#fff6d0') + circle(bx(x), by(y), q * 0.3, '#fff')));
    s += con([[-15.2, 9.6, 12], [-12.8, 12.8], [-10.6, 15.6, 14], [-7.2, 16.4], [-5.6, 13.6], [-9.2, 10.4]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1]]);
    s += con([[10.2, 16.2, 13], [12.8, 13.4], [15.6, 10.2, 12], [13.6, 7.2], [16.2, 4.6]], [[0, 1], [1, 2], [2, 3], [3, 4]]);
    s += con([[-15.6, -1.6], [-13.2, -4.2, 13], [-10.2, -2.6], [-11.4, -8.6], [-14.6, -9.4, 11]], [[0, 1], [1, 2], [1, 3], [3, 4]]);
    s += con([[13.4, -1.6, 12], [15.8, -4.4], [12.6, -7.4], [10.2, -10.6, 13], [14.2, -11.2]], [[0, 1], [1, 2], [2, 3], [2, 4]]);
    s += twinkles(r, 60, BW, BH, '#ffffff', 10);
    // falling stars: long tails across the upper field toward the dish
    for (const [x, y, len, rot] of [[-13.6, 17.6, 330, 38], [-3.2, 19.6, 250, 66], [12.4, 18.4, 300, 128], [16.6, 12.6, 220, 150], [-16.4, 6.4, 120, 20]]) s += at(bx(x), by(y), rot, 1, path(`M0,0 L${len},-7 L${len},7Z`, doc.lin([[0, '#fff6d0', 0], [1, '#fff6d0', 0.9]], 0, 0, 1, 0)), up(0.9, star(len, 0, 22, 8, 5, GOLD, 'stroke="#fff" stroke-width="2"')));
    // crescent moon, and the observatory on its hill behind the attacker
    s += at(bx(-15.4), by(0.2), -20, 0.8, up(0.8, path('M0,-74 A74,74 0 1,0 60,44 A58,58 0 1,1 0,-74Z', '#fff1b8', `stroke="${GOLD}" stroke-width="3"`)));
    const A = L.decor.find(d => d.type === 'attacker'), ax = bx(A.x), ay = by(A.y);
    s += path(`M0,${ay + 150} Q${ax - 260},${ay + 20} ${ax},${ay + 40} Q${ax + 260},${ay + 20} ${BW},${ay + 150} L${BW},${BH} L0,${BH}Z`, NAVY, 'opacity=".9"') + at(ax, ay + 22, 0, 0.74, up(0.5, rect(-120, -72, 240, 120, '#1c2c66', `stroke="${PALE}" stroke-width="3"`)), up(0.8, path('M-120,-72 A120,104 0 0,1 120,-72Z', '#c9cfdd', `stroke="${NAVY}" stroke-width="4"`)), up(0.2, path('M-16,-176 L16,-176 L22,-72 L-22,-72Z', NAVY)), up(0.7, rect(-152, 48, 304, 16, '#c9cfdd')), up(0.9, text('OBSERVATORY', 0, 86, 22, GOLD, { spacing: 4 })));
    for (const d of L.decor) {
      if (d.type === 'wing' && !d.style?.shield) s += at(bx(d.x), by(d.y - 0.3), 0, 1, up(0.4, circle(0, 0, 2.3 * BPX, NAVY, `stroke="${GOLD}" stroke-width="5" opacity=".9"`)), up(0.7, star(0, 0, 58, 22, 8, hexA(GOLD, 0.5))));
      if (d.type === 'pocket' && d.id === 'well') s += up(0.55, rrect(bx(d.x) - 88, by(d.y - 1.8) - 15, 176, 30, 8, NAVY, `stroke="${GOLD}" stroke-width="2"`)) + up(1, text('WISHING WELL', bx(d.x), by(d.y - 1.8), 15, GOLD, { spacing: 2 }));
      if (d.type === 'pocket' && d.role === 'side') s += at(bx(d.x), by(d.y - 0.2), 0, 1, up(0.6, star(0, 0, 56, 24, 5, GOLD, `stroke="${NAVY}" stroke-width="4"`)));
      if (d.type === 'dome') s += at(bx(d.x), by(d.y), 0, 1, sunburst(0, 0, 16, ['rgba(255,236,170,.55)', 'rgba(255,255,255,0)'], 96, 0.16), (([x, y]) => up(0.9, text('NORTH STAR', bx(x) - bx(d.x), by(y) - by(d.y), 16, GOLD, { spacing: 3 })))(freeSpot(L, d.x, d.y + 2.6, 5.3, 0.45, { reach: 3.5 })));
    }
    return s;
  }, ({ doc, r }) => {
    let s = speckle(r, 900, ['#2f5fd0', '#9fb8f2', '#ffffff', '#f0c24a'], BW, BH, 2, 7);
    for (const [sx, sy] of [[-1, 1], [1, 1]]) s += at(bx(sx * 17.8), by(sy * 21.6), 0, 1, compass(92));
    return s;
  });
  // medallion spinner face: navy with a gold compass star
  const me = new Doc(256, 256); me.add(up(0.6, circle(128, 128, 126, NAVY)), up(0.9, circle(128, 128, 116, 'none', `stroke="${GOLD}" stroke-width="6"`)), up(0.1, circle(128, 128, 100, '#1d3a8c')), at(128, 128, 0, 1, compass(96)));
  return { ...files('board', doc), ...files('medallion', me) };
};
