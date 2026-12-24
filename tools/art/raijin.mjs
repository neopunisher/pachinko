// CR RAIJIN GOLD 319: the thunder god's ring of drums over a sea of storm cloud, everything gilded.
import { modernBoard } from './modern.mjs';
import { Doc, BW, BH, by, bx, hexA, rect, circle, ellipse, stroke, path, at, text, tomoe, bolt, cloud, sunburst, star, rng, rrect, line, SERIF, up, files } from './lib.mjs';

const GOLD = ['#fff3b0', '#ffcf40', '#b8791a'];
const drum = (doc, r, c = '#c8102e') => circle(0, 0, r * 1.16, doc.lin([[0, GOLD[0]], [0.5, GOLD[1]], [1, GOLD[2]]])) + tomoe(r, '#16110c', '#fff6dc') + circle(0, 0, r, 'none', `stroke="${c}" stroke-width="${r * 0.12}"`) + [0, 1, 2, 3, 4, 5, 6, 7].map(i => circle(Math.cos(i * Math.PI / 4) * r * 1.08, Math.sin(i * Math.PI / 4) * r * 1.08, r * 0.07, '#5a3a08')).join('');
export default (m, L) => {
  const p = m.palette;
  // reel symbols: 1 bolt, 2 cloud, 3 drum, 4 fan, 5 gourd, 6 koban coin, 7 the gold seven, 8 wind bag
  const sym = new Doc(256 * 8, 256), cell = (i, body) => sym.add(at(i * 256 + 128, 128, 0, 1, body)), g = sym.lin([[0, GOLD[0]], [0.45, GOLD[1]], [1, GOLD[2]]]);
  cell(0, path('M18,-104 L-58,14 L-8,14 L-30,104 L62,-26 L8,-26Z', g, 'stroke="#5a3a08" stroke-width="6" stroke-linejoin="round"'));
  cell(1, at(0, 8, 0, 1, cloud(200, '#f4f7ff', 'stroke="#31426b" stroke-width="6"') + stroke('M-60,-4 q20,-22 40,0 M10,26 q20,-22 40,0', '#31426b', 5)));
  cell(2, drum(sym, 84));
  cell(3, path('M0,84 L-104,-34 A118,118 0 0,1 104,-34Z', '#c8102e', 'stroke="#5a3a08" stroke-width="6" stroke-linejoin="round"') + [-60, -30, 0, 30, 60].map(a => `<g transform="rotate(${a} 0 84)">${line(0, 84, 0, -34, GOLD[1], 4)}</g>`).join('') + circle(0, -6, 26, GOLD[1]) + circle(0, 84, 9, '#5a3a08'));
  cell(4, path('M0,-98 C-10,-98 -14,-86 -12,-76 C-40,-66 -48,-28 -26,-10 C-66,6 -70,74 0,92 C70,74 66,6 26,-10 C48,-28 40,-66 12,-76 C14,-86 10,-98 0,-98Z', '#2f9a58', 'stroke="#0f4a26" stroke-width="6"') + rect(-34, -16, 68, 12, '#c8102e') + stroke('M-20,20 C-34,40 -30,62 -12,74', '#bff0cf', 6));
  cell(5, ellipse(0, 0, 66, 98, g, 'stroke="#5a3a08" stroke-width="6"') + ellipse(0, 0, 50, 82, 'none', 'stroke="#8a5a10" stroke-width="3"') + [-56, -28, 28, 56].map(y => line(-34, y, 34, y, '#8a5a10', 4)).join('') + rrect(-14, -14, 28, 28, 4, '#8a5a10'));
  cell(6, text('7', 4, 10, 240, g, { font: `Impact,'Arial Black',sans-serif`, stroke: '#7a1010', sw: 12, style: 'italic' }) + star(74, -70, 26, 7, 4, '#fff'));
  cell(7, path('M-96,-20 C-70,-92 60,-92 92,-30 C110,10 80,70 20,84 C-50,98 -110,50 -96,-20Z', '#f4f0e0', 'stroke="#4a4030" stroke-width="6"') + stroke('M-60,-10 C-20,-50 40,-40 54,0 M-50,30 C-10,0 40,10 46,40', '#4a4030', 5) + path('M-104,-10 l-26,-20 l4,44Z', '#c8102e'));
  // screen backdrop: storm sky with the drum ring
  const sc = new Doc(704, 512), r2 = rng(319); sc.add(rect(0, 0, 704, 512, sc.lin([[0, '#1a0e02'], [0.55, '#6a3a04'], [1, '#e89a10']])), sunburst(352, 300, 24, ['rgba(255,220,120,.10)', 'rgba(255,255,255,.05)'], 900, 0.13));
  for (let i = 0; i < 8; i++) { const a = Math.PI + (i + 0.5) / 8 * Math.PI; sc.add(at(352 + Math.cos(a) * 300, 330 + Math.sin(a) * 250, 0, 1, drum(sc, 26))); }
  for (let i = 0; i < 9; i++) sc.add(at(r2() * 704, 380 + r2() * 130, 0, 1, cloud(150 + r2() * 160, i % 2 ? '#3a2408' : '#52330a', 'opacity=".9"')));
  sc.add(bolt(120, 60, 250, 12, '#fff06a', r2, 6), bolt(590, 40, 280, -10, '#7df9ff', r2, 6));
  const board = modernBoard(m, L, (doc, { r, cx, cy }) => {
    let s = up(0.16, sunburst(cx, cy, 36, [hexA('#fff06a', 0.13), hexA('#ffb81c', 0.07)], 2000, 0.09));
    // the ring round the screen; the drums themselves are real ones on this board, with rays behind them
    for (const d of L.decor) if (d.type === 'popper') s += at(bx(d.x), by(d.y), 0, 1, up(0.3, sunburst(0, 0, 16, [hexA('#ffe27a', 0.5), hexA('#ffb81c', 0.12)], 128, 0.12)) + up(0.55, circle(0, 0, 118, 'none', `stroke="${hexA('#ffcf40', 0.7)}" stroke-width="5"`)));
    s += up(0.5, stroke(`M${cx - 468},${cy + 20} A470,430 0 0,1 ${cx + 468},${cy + 20}`, hexA('#ffcf40', 0.55), 6));
    // cloud sea across the lower board, lightning out of it
    for (let i = 0; i < 26; i++) { const y = by(-3) + r() * 760, w = 170 + r() * 260; s += at(r() * BW, y, 0, 1, up(0.25 + (i % 4) * 0.1, cloud(w, i % 3 ? hexA('#2a1602', 0.75) : hexA('#6a4208', 0.7), `stroke="${hexA('#ffcf40', 0.5)}" stroke-width="3"`))); }
    s += up(0.95, bolt(bx(-14.6), by(8.5), 210, 8, '#fff06a', r, 9), bolt(bx(14.6), by(8), 420, -8, '#7df9ff', r, 9), bolt(bx(-16), by(-3.5), 300, -16, '#7df9ff', r, 7), bolt(bx(6), by(-9), 260, 10, '#fff06a', r, 7));
    for (let i = 0; i < 46; i++) { const x = r() * BW, y = BH * 0.5 + r() * BH * 0.5, q = 9 + r() * 12; s += up(0.6, ellipse(x, y, q, q * 0.72, doc.lin([[0, GOLD[0]], [1, GOLD[2]]]), `opacity="${(0.4 + r() * 0.4).toFixed(2)}" transform="rotate(${(r() * 60 - 30).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"`)); }
    s += up(0.45, text('雷', bx(14.2), by(-3.2), 150, hexA('#fff06a', 0.3), { font: SERIF }));
    return s;
  }, { seed: 319, burst: false, rings: false, waves: false, stars: 60, labels: { attacker: 'GOLD VAULT', denchu: 'FAN', gate: 'GATE' } });
  const head = new Doc(256, 256); head.add(at(128, 128, 0, 1, up(0.6, drum(head, 104))));
  return { ...files('board', board), ...files('drum', head), 'art/symbols.svg': sym.toString(), 'art/screen.svg': sc.toString() };
};
