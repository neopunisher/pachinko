// HONEY CLOCK 1973: a meadow board. Honeycomb behind the clock, clover and flowers, bees with their flight lines.
import { antiqueBoard, splash } from './antique.mjs';
import { Doc, BW, BH, bx, by, BPX, rect, circle, ellipse, stroke, path, at, text, bee, clover, flower, leaf, hexGrid, hexA, ngon, SERIF, sunburst, up, files } from './lib.mjs';

const GREEN = '#3f9a3a', DARK = '#1f5a24', HONEY = '#f2b21c', BROWN = '#5a3410', RED = '#c8102e';
export default (m, L) => {
  const doc = antiqueBoard(m, L, { seed: 1973, sheet: '#dfe8c2', field: '#eef4d6', ring: '#2f7d2c', title: 'HONEY CLOCK', ink: DARK, band: '#2f7d2c',
    cards: [['HOW TO PLAY', 'A ball in the hive door sets the clock hand running. 3, 6 and 9 are flower hours: every tulip opens.'], ['QUEEN\'S HOUR', 'When the hand stops on 12 the honey store opens for three rounds. 15 balls for every one in.']] },
  ({ doc, r, X, Y }) => {
    let s = '';
    // sprayed meadow greens and a warm patch of sun
    s += splash(r, bx(-10), by(-8), 330, '#8fcf6a', 12, `opacity=".85" ${doc.blur(6)}`) + splash(r, bx(11), by(-6), 300, '#8fcf6a', 12, `opacity=".85" ${doc.blur(6)}`) + splash(r, bx(0), by(-14), 300, '#6dbb50', 11, `opacity=".9" ${doc.blur(6)}`) + splash(r, bx(12), by(14), 180, '#ffe58a', 10, `opacity=".9" ${doc.blur(5)}`);
    // honeycomb spreading from behind the clock
    const C = L.decor.find(d => d.type === 'clock'), cx = bx(C.x), cy = by(C.y);
    s += `<g ${doc.clip(splash(r, cx, cy + 30, 330, '#000', 14))}>${rect(0, 0, BW, BH, '#f7c84a')}${up(-0.9, rect(0, 0, BW, BH, hexGrid(doc, 30, '#b8791f', 5, '#f9d568')))}</g>`;
    for (let i = 0; i < 16; i++) { const a = r() * 6.28, q = 240 + r() * 150; s += at(cx + Math.cos(a) * q * 1.1, cy + 30 + Math.sin(a) * q, 0, 1, up(0.5, ngon(0, 0, 30, 6, r() < 0.5 ? '#f9d568' : '#f2b21c', 'stroke="#b8791f" stroke-width="5"', 0))); }
    s += at(cx, cy, 0, 1, sunburst(0, 0, 12, ['rgba(255,255,255,.5)', 'rgba(255,255,255,0)'], 190, 0.2), up(0.6, circle(0, 0, C.r * BPX + 26, '#fff7d6', `stroke="${RED}" stroke-width="7"`)));
    // honey dripping from the comb toward the hive door
    for (const [x, len] of [[-70, 150], [-30, 215], [18, 180], [62, 120]]) s += up(0.65, path(`M${cx + x - 13},${cy + 150} L${cx + x - 13},${cy + 150 + len} a13,15 0 0,0 26,0 L${cx + x + 13},${cy + 150}Z`, HONEY, `stroke="#b8791f" stroke-width="3"`)) + ellipse(cx + x - 5, cy + 150 + len - 4, 3, 9, '#fff', 'opacity=".7"');
    // the honey store: a straw skep behind the attacker
    const A = L.decor.find(d => d.type === 'attacker'), ax = bx(A.x), ay = by(A.y);
    for (let k = 0; k < 6; k++) { const w = 215 - k * 30, y = ay + 44 - k * 36; s += up(0.35 + k * 0.08, ellipse(ax, y, w, 23, k % 2 ? '#d99a2a' : '#e8b23a', `stroke="${BROWN}" stroke-width="3"`)); }
    // grass along the foot, clover everywhere, flowers at the tulips
    for (let i = 0; i < 90; i++) { const x = r() * BW, h = 50 + r() * 90, y = by(-13.5) + r() * 150; s += up(0.3 + (i % 3) * 0.1, path(`M${x.toFixed(0)},${y.toFixed(0)} q${((r() - 0.5) * 30).toFixed(0)},${(-h * 0.6).toFixed(0)} ${((r() - 0.5) * 44).toFixed(0)},${(-h).toFixed(0)} q${(4 + r() * 5).toFixed(0)},${(h * 0.5).toFixed(0)} 7,${h.toFixed(0)}Z`, r() < 0.5 ? GREEN : '#57b04a')); }
    for (let i = 0; i < 34; i++) { const a = r() * 6.28, q = 330 + r() * 200; s += at(X + Math.cos(a) * q, Y + Math.sin(a) * q, r() * 360, 1, clover(16 + r() * 22, r() < 0.5 ? GREEN : '#4fae45', DARK)); }
    for (const d of L.decor) {
      if (d.type === 'wing') { s += up(0.45, stroke(`M${bx(d.x)},${by(d.y - 1)} C${bx(d.x) + 14},${by(d.y - 3)} ${bx(d.x) - 12},${by(d.y - 5)} ${bx(d.x) + 4},${by(d.y - 7.2)}`, DARK, 7)); for (const [lx, ly, rot] of [[6, -2.6, -30], [-4, -4.6, 210]]) s += at(bx(d.x) + lx, by(d.y + ly), rot, 1, leaf(64, 15, GREEN, DARK)); s += at(bx(d.x), by(d.y - 0.3), 0, 1, flower(72, 8, '#ff8fb0', '#ffd23a', '#c8102e')); }
      if (d.type === 'pocket' && d.role === 'side') s += at(bx(d.x), by(d.y - 0.2), 0, 1, flower(50, 6, '#ffffff', HONEY));
      if (d.type === 'pocket' && d.id === 'start') s += at(bx(d.x), by(d.y - 0.6), 0, 1, up(0.6, path('M-70,58 L-70,0 A70,74 0 0,1 70,0 L70,58Z', '#e8b23a', `stroke="${BROWN}" stroke-width="5"`)), up(-0.3, path('M-24,58 L-24,34 A24,26 0 0,1 24,34 L24,58Z', BROWN)), up(0.9, text('HIVE', 0, 78, 22, BROWN, { spacing: 3 })));
      if (d.type === 'pocket' && d.id?.startsWith('bud')) s += at(bx(d.x), by(d.y - 0.2), 0, 1, flower(46, 5, '#ff8fb0', '#ffd23a'));
    }
    s += up(1, text('HONEY STORE', ax + 24, ay + 92, 22, '#fff7d6', { spacing: 2, stroke: BROWN, sw: 6 }));
    // bees and their dotted flight lines
    for (const [x, y, rot, k, path_] of [[-10.5, 13.2, -20, 1.5, 'q60,70 150,40 t120,60'], [9.4, 9.6, 200, 1.3, 'q-70,50 -120,-10 t-110,50'], [-14.2, -2.6, 30, 1.2, 'q50,-60 110,-30 t90,-70'], [14.6, -1.4, 160, 1.25, 'q-40,70 -110,50'], [6.6, -11.4, 10, 1.1, 'q40,-40 70,-90'], [-5.2, -1.2, -40, 1.0, 'q40,50 100,30']]) s += path(`M${bx(x) + 40},${by(y)} ${path_}`, 'none', `stroke="${BROWN}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round" opacity=".7"`) + at(bx(x), by(y), rot, k, bee());
    return s;
  }, ({ doc, r }) => {
    let s = up(-0.7, rect(0, 0, BW, BH, hexGrid(doc, 26, 'rgba(47,125,44,.28)', 3)));
    for (const [sx, sy] of [[-1, 1], [1, 1]]) s += at(bx(sx * 18.2), by(sy * 22.2), 0, 1, flower(86, 10, '#ffffff', HONEY, '#b8791f'));
    return s;
  });
  // clock face: twelve hours. 12 is the Queen's crown, 3/6/9 are flower hours.
  const cf = new Doc(512, 512), R = 256; cf.add(circle(R, R, 256, '#fff8de'));
  for (let h = 0; h < 12; h++) { const a0 = (h - 0.5) * 30 - 90, a1 = a0 + 30, p = a => [R + Math.cos(a * Math.PI / 180) * 256, R + Math.sin(a * Math.PI / 180) * 256], col = h === 0 ? '#ffcf3a' : h % 3 === 0 ? '#ffc1d3' : h % 2 ? '#fff8de' : '#f6ecc4'; cf.add(up(h % 2 ? 0.1 : 0.2, path(`M${R},${R} L${p(a0)} A256,256 0 0,1 ${p(a1)}Z`, col, 'stroke="#b8791f" stroke-width="2"'))); }
  for (let h = 1; h <= 12; h++) { const a = (h * 30 - 90) * Math.PI / 180, x = R + Math.cos(a) * 178, y = R + Math.sin(a) * 178; cf.add(up(0.85, h === 12 ? at(x, y + 4, 0, 1, path('M-46,26 L-52,-26 L-24,-2 L0,-36 L24,-2 L52,-26 L46,26Z', '#c8102e', 'stroke="#5a3410" stroke-width="5" stroke-linejoin="round"'), circle(0, -40, 7, '#c8102e'), circle(-54, -30, 6, '#c8102e'), circle(54, -30, 6, '#c8102e'), rect(-46, 26, 92, 12, '#5a3410')) : h % 3 === 0 ? at(x, y, 0, 1, flower(46, 6, '#e23a5a', '#ffd23a'), text(String(h), 0, 1, 30, '#5a3410')) : text(String(h), x, y, 62, '#5a3410', { font: SERIF }))); }
  cf.add(up(0.9, circle(R, R, 250, 'none', 'stroke="#5a3410" stroke-width="10"')), up(0.45, circle(R, R, 92, '#f9d568', 'stroke="#b8791f" stroke-width="6"')), rect(R - 92, R - 92, 184, 184, hexGrid(cf, 20, '#b8791f', 3), `${cf.clip(circle(R, R, 90, '#000'))}`), at(R, R + 4, -90, 1.25, bee()));
  // daisy spinner face and the bee ornament
  const da = new Doc(256, 256); da.add(up(0.8, circle(128, 128, 126, RED)), up(0.1, circle(128, 128, 104, '#2f7d2c')), at(128, 128, 0, 1, flower(104, 12, '#ffffff', '#ffd23a', '#e8862a')));
  const be = new Doc(300, 260); be.add(at(158, 150, 0, 3.0, bee()));
  return { ...files('board', doc), ...files('clock', cf), ...files('daisy', da), ...files('bee', be) };
};
