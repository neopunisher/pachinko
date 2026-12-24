// CR ORBITAL GUARD ZERO: a station over a silent planet. Drum faces carry the three pilots' unit marks.
import { modernBoard } from './modern.mjs';
import { Doc, BW, BH, by, bx, hexA, rect, circle, ellipse, stroke, path, poly, at, ngon, text, hexGrid, twinkles, line, star, up, files } from './lib.mjs';

export default (m, L) => {
  const p = m.palette;
  // eight drum faces: bold numeral on a hex badge. Odd numbers (fever) are the pilots' hot colours, 7 is the Guard Frame itself.
  const sym = new Doc(256 * 8, 256), HOT = ['#e0103c', '#ff7a00', '#c018d8', '#e0103c'], COOL = ['#1b3fa8', '#0a7f8f', '#3a2ab0', '#1b6fa8'];
  for (let i = 0; i < 8; i++) {
    const hot = i % 2 === 0, col = hot ? HOT[i / 2] : COOL[(i - 1) / 2], cx = i * 256 + 128;
    sym.add(at(cx, 128, 0, 1, ngon(0, 0, 118, 6, col, 'opacity=".16"', 0) + ngon(0, 0, 118, 6, 'none', `stroke="${col}" stroke-width="7"`, 0) + ngon(0, 0, 100, 6, 'none', `stroke="${col}" stroke-width="2" opacity=".6"`, 0)
      + (i === 6 ? path('M-70,-34 L0,-74 L70,-34 L52,-22 L0,-52 L-52,-22Z', col) + path('M-58,60 L-30,44 L30,44 L58,60 L30,72 L-30,72Z', col, 'opacity=".8"') : poly([[-92, 0], [-78, -9], [-78, 9]], col) + poly([[92, 0], [78, -9], [78, 9]], col))
      + text(String(i + 1), 0, 6, 150, col, { font: `Impact,'Arial Black',sans-serif`, stroke: '#ffffff', sw: 6, style: 'italic' })
      + rect(-72, 82, 144, 28, col, 'rx="6"') + text(i === 6 ? 'GUARD FRAME' : `UNIT-0${(i % 3) + 1}`, 0, 96, i === 6 ? 14 : 17, '#fff', { spacing: i === 6 ? 1 : 3 })));
  }
  const board = modernBoard(m, L, (doc, { r, cx, cy }) => {
    let s = up(-0.7, rect(0, 0, BW, BH, hexGrid(doc, 34, hexA(p.b, 0.13), 2)));
    s += twinkles(r, 70, BW, BH, '#ffffff', 8);
    // the planet below, with its night side toward us
    s += circle(BW / 2, BH + 560, 900, doc.rad([[0.86, '#0b0618'], [0.97, hexA(p.b, 0.55)], [1, hexA(p.a, 0.0)]]));
    s += up(0.6, stroke(`M0,${BH - 250} Q${BW / 2},${BH - 420} ${BW},${BH - 250}`, hexA(p.a, 0.45), 4, doc.glow(p.a, 6)));
    // orbit rings around the screen and the station on them
    for (const [rx, ry, rot, c] of [[560, 150, -18, p.a], [640, 210, 14, p.b], [470, 110, -34, p.c]]) s += at(cx, cy + 60, rot, 1, up(0.45, ellipse(0, 0, rx, ry, 'none', `stroke="${hexA(c, 0.34)}" stroke-width="4"`)));
    const wing = x => up(0.55, rect(x, -26, 40, 52, hexA(p.a, 0.4))) + up(0.2, [-13, 0, 13].map(y => line(x + 3, y, x + 37, y, 'rgba(0,0,0,.3)', 1.5)).join('')), station = at(bx(13.2), by(-2.2), -18, 1, up(0.5, rect(-70, -7, 140, 14, hexA(p.b, 0.55))) + up(0.8, circle(0, 0, 30, 'none', `stroke="${hexA(p.b, 0.7)}" stroke-width="9"`)) + up(1, circle(0, 0, 11, hexA(p.c, 0.8))) + wing(-112) + wing(72) + line(-112, 0, -72, 0, '#fff', 1.5, 'opacity=".5"') + line(72, 0, 112, 0, '#fff', 1.5, 'opacity=".5"'));
    // Guard Frame helm, faint, behind the lower field
    const helm = at(bx(-2.6), by(-15.2), -8, 1.05, up(0.5, path('M0,-120 L46,-70 L60,10 L34,70 L0,90 L-34,70 L-60,10 L-46,-70Z', hexA(p.b, 0.2), `stroke="${hexA(p.b, 0.55)}" stroke-width="4"`)) + up(0.2, path('M-48,-22 L0,-2 L48,-22 L40,6 L0,22 L-40,6Z', hexA(p.a, 0.6), doc.glow(p.a, 5))) + up(0.8, path('M0,-120 L10,-176 L0,-196 L-10,-176Z', hexA(p.c, 0.55))) + line(-60, 10, -96, -38, hexA(p.b, 0.5), 5) + line(60, 10, 96, -38, hexA(p.b, 0.5), 5));
    // hazard chevrons framing the launch door
    let haz = ''; const atk = L.decor.find(d => d.type === 'attacker'); for (let i = -5; i <= 5; i++) haz += up(0.5, path(`M${bx(atk.x) + i * 30 - 9},${by(atk.y - 4.3)} l18,0 l-12,22 l-18,0Z`, hexA(p.c, 0.6)));
    return s + station + helm + haz;
  }, { seed: 159, burst: false, waves: false, stars: 120, labels: { attacker: 'LAUNCH BAY', denchu: 'CRADLE', start: 'SYNC', warp: 'DOCK' } });
  return { ...files('board', board), 'art/symbols.svg': sym.toString() };
};
