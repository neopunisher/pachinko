// DRAGON GATE KOI 1971: cream sheet, a sprayed red sun-splash, a waterfall down the middle and koi climbing it.
import { antiqueBoard, splash } from './antique.mjs';
import { Doc, BW, BH, bx, by, BPX, rect, circle, ellipse, stroke, path, at, text, koi, seigaiha, leaf, hexA, arcPath, SERIF, sunburst, star, up, files } from './lib.mjs';

export default (m, L) => {
  const RED = '#d8322a', BLUE = '#1f5fa8', INK = '#3a2a22';
  const doc = antiqueBoard(m, L, { seed: 1971, sheet: '#e6dcc0', field: '#f4eeda', ring: '#b3261e', title: 'DRAGON GATE KOI', ink: '#8a2018', band: '#b3261e',
    cards: [['HOW TO PLAY', 'Ball in the red gate pocket opens the upper tulips and turns the reels. Each tulip opens the one below.'], ['登 竜 門', 'Three alike on the reels and the Dragon Gate opens for three rounds. 15 balls for every one in.']] },
  ({ doc, r, X, Y, R }) => {
    let s = '';
    // sprayed colour: the big red splash top-left, a blue one lower right, like the hand-finished boards
    s += splash(r, bx(-7.5), by(12), 330, RED, 13, `opacity=".9" ${doc.blur(5)}`) + splash(r, bx(-12), by(4), 170, RED, 9, `opacity=".85" ${doc.blur(4)}`) + splash(r, bx(11.5), by(-9.5), 250, BLUE, 12, `opacity=".8" ${doc.blur(5)}`) + splash(r, bx(13), by(9), 150, '#f2b233', 9, `opacity=".75" ${doc.blur(4)}`);
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = 300 + r() * 170; s += circle(bx(-7.5) + Math.cos(a) * q * 1.1, by(12) + Math.sin(a) * q, 3 + r() * 11, RED, `opacity="${(0.5 + r() * 0.4).toFixed(2)}"`); }
    // pearl halo behind the dome
    const pe = L.decor.find(d => d.type === 'dome'); s += at(bx(pe.x), by(pe.y), 0, 1, up(0.25, sunburst(0, 0, 12, ['rgba(255,236,170,.75)'], 150, 0.13)), up(0.5, circle(0, 0, 76, '#fff6dc', 'stroke="#c9a03a" stroke-width="5"')));
    // the falls: a pale band down the centre with white water lines, breaking into the pool
    const fw = 150, top = by(4.2), bot = by(-8.2);
    s += rect(X - fw / 2, top, fw, bot - top, doc.lin([[0, '#bfe0ee', 0.0], [0.15, '#bfe0ee', 0.9], [1, '#e9f6fa', 0.95]]));
    for (let i = 0; i < 15; i++) { const x = X - fw / 2 + 8 + i * (fw - 16) / 14, y0 = top + 30 + r() * 120; s += up(0.4, stroke(`M${x.toFixed(0)},${y0.toFixed(0)} C${(x + (r() - 0.5) * 10).toFixed(0)},${(y0 + 120).toFixed(0)} ${(x + (r() - 0.5) * 10).toFixed(0)},${(bot - 120).toFixed(0)} ${x.toFixed(0)},${(bot - r() * 40).toFixed(0)}`, i % 3 ? '#ffffff' : '#7fbfd8', 2 + r() * 3, 'opacity=".85"')); }
    // pool: wave scales across the foot of the field, foam where the falls land
    s += up(0.5, path(`M0,${bot - 30} Q${X - 300},${bot - 90} ${X - fw / 2},${bot - 10} L${X + fw / 2},${bot - 10} Q${X + 300},${bot - 90} ${BW},${bot - 30} L${BW},${BH} L0,${BH}Z`, seigaiha(doc, 30, '#2f6fb0', '#d7ecf3', 2.5), 'opacity=".95"'));
    for (let i = 0; i < 30; i++) s += up(0.35 + (i % 3) * 0.1, circle(X + (r() - 0.5) * 260, bot + (r() - 0.6) * 46, 8 + r() * 20, '#ffffff', `opacity="${(0.55 + r() * 0.4).toFixed(2)}"`));
    // the gate itself over the attacker: two posts and a curved beam
    const A = L.decor.find(d => d.type === 'attacker'), gx = bx(A.x), gy = by(A.y);
    s += at(gx, gy, 0, 1, up(0.55, rect(-150, -150, 22, 215, RED), rect(128, -150, 22, 215, RED), rect(-166, -112, 332, 16, RED)), up(0.75, path('M-196,-150 Q0,-186 196,-150 L188,-124 Q0,-158 -188,-124Z', '#7a1410')), up(0.7, rect(-17, -128, 34, 44, '#16110c')), up(1, text('龍', 0, -106, 26, '#ffd76a', { font: SERIF })));
    // koi climbing: big pair flanking the falls, smaller ones in the pool
    for (const [x, y, rot, k, patch] of [[-5.6, -0.6, 78, 1.0, RED], [5.4, 2.6, 104, 0.9, '#e8862a'], [-12.2, -9.6, 40, 0.62, RED], [11.6, -3.2, 128, 0.7, RED], [4.8, -13.4, 15, 0.5, '#e8862a'], [-6.4, -14.2, 160, 0.5, RED]]) s += at(bx(x), by(y), rot, k, `<g ${doc.shadow(0, 5, 5, 0.25)}>${koi(doc, '#fbf7ee', patch, INK)}</g>`);
    // maple leaves on the water, pine sprigs top right
    for (let i = 0; i < 11; i++) { const x = r() * BW, y = bot + 40 + r() * 260; s += at(x, y, r() * 360, 0.6 + r() * 0.5, up(0.6, star(0, 0, 26, 9, 5, ['#d8322a', '#e8862a', '#f2b233'][i % 3], `stroke="${INK}" stroke-width="1.5" opacity=".9"`))); }
    for (const [x, y, rot] of [[10.5, 15.6, 200], [14.2, 12.2, 230], [7.2, 17.6, 185]]) for (let k = -3; k <= 3; k++) s += at(bx(x), by(y), rot + k * 15, 1, leaf(120, 7, '#2f7a52'));
    // old-style feature labels
    for (const d of L.decor) {
      if (d.type === 'wing' && !d.style?.shield) s += up(0.45, circle(bx(d.x), by(d.y - 0.4), 2.25 * BPX, '#fff8e6', `stroke="${RED}" stroke-width="5" opacity=".92"`));
      if (d.type === 'pocket' && d.role === 'side') s += up(0.45, rect(bx(d.x) - 40, by(d.y) - 8, 80, 52, BLUE, 'rx="8"'));
      if (d.type === 'pocket' && d.id === 'start') s += up(0.9, text('GATE', bx(d.x), by(d.y - 2.2), 26, RED, { spacing: 4 }));
    }
    return s;
  }, ({ doc }) => {
    // corners: red fans top, wave scales bottom
    let s = ''; for (const sx of [-1, 1]) { const ox = bx(sx * 19.4), oy = by(23.2); for (let k = 5; k >= 1; k--) s += up(1 - k * 0.15, circle(ox, oy, k * 30, k % 2 ? RED : '#f4eeda', 'stroke="#7a1410" stroke-width="2"')); }
    return s + up(0.5, rect(0, BH - 260, BW, 260, seigaiha(doc, 22, '#b3261e', '#e6dcc0', 2), 'opacity=".55"'));
  });
  // spinner face: blue and white pinwheel with a red hub ring
  const sp = new Doc(256, 256); sp.add(circle(128, 128, 126, '#f7f4ea'));
  for (let i = 0; i < 6; i++) sp.add(up(0.55, `<g transform="rotate(${i * 60} 128 128)">${path('M128,128 C150,90 150,40 128,4 C190,20 214,70 128,128Z', BLUE)}</g>`));
  sp.add(up(0.85, circle(128, 128, 120, 'none', `stroke="${BLUE}" stroke-width="10"`)), up(1, circle(128, 128, 44, '#f7f4ea', `stroke="${RED}" stroke-width="12"`)));
  return { ...files('board', doc), ...files('spinner', sp) };
};
