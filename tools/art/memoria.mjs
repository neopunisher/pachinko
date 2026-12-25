import { modernBoard } from './modern.mjs';
import { bx, by, BPX, BW, BH, hexA, mix, circle, ellipse, stroke, path, line, rect, rrect, star, flower, up, flat, files, at } from './lib.mjs';
// Dusk over a hill meadow, as it might be drawn on the last page of an old book of spells: the river of stars and a few constellations nobody
// else has names for, the dial of an astrolabe engraved round the middle, hills in flower below, and the book itself lying open at the door.
// Every part's place is read from the board, so the print follows when a part is moved
export default (m, L) => {
  const E = m.board.elements, of = t => L.decor.filter(d => d.type === t), glades = of('chrono'), dials = of('dial'), att = of('attacker')[0] ?? { x: 0, y: -16, hw: 2.9 }, pockets = of('pocket').filter(d => d.id !== 'start'), W = m.rules?.wind ?? 9, cm = BPX;
  const under = of('gate').filter(g => dials.some(d => Math.abs(d.x - g.x) < (d.r ?? 2.7) + 1.5 && d.y > g.y && d.y - g.y < (d.r ?? 2.7) + 4)); // a gate right under the dial: its name goes below it
  const kind = d => /bloom/.test(d.id) ? 'bloom' : /lantern/.test(d.id) || E.find(e => e.id === d.id)?.role === 'prize' ? 'lantern' : 'stone';
  // the middle of the dial: between the glades, and wide enough to go round them
  const cx = att.x, cy = glades.length ? glades.reduce((a, g) => a + g.y, 0) / glades.length + 0.8 : 3, R1 = Math.min(16.2, glades.length ? Math.max(...glades.map(g => Math.hypot(g.x - cx, g.y - cy) + g.r + 1.5)) : 14.5);
  return files('board', modernBoard(m, L, (doc, { p, r }) => {
    const X = x => bx(x).toFixed(1), Y = y => by(y).toFixed(1), P = (x, y) => `${X(x)},${Y(y)}`, n1 = v => v.toFixed(1), TAU = Math.PI * 2; let s = '';
    // ---- the sky: blue that is still going dark, the last of the day low down, the river of stars across the top
    s += rect(0, 0, BW, BH, doc.rad([[0, '#34489c', 0.62], [0.5, '#1c2a6a', 0.34], [1, '#060814', 0]], bx(cx), by(cy + 5), 720));
    s += rect(0, by(2), BW, 11 * cm, doc.lin([[0, '#f2a878', 0], [0.55, '#e99a80', 0.20], [0.82, '#f3d48a', 0.15], [1, '#f3d48a', 0]]));
    s += at(bx(cx - 2), by(L.CY + 9.5), -22, 1, ellipse(0, 0, 640, 100, doc.rad([[0, '#b8c8ff', 0.27], [0.6, '#8f9fe8', 0.10], [1, '#8f9fe8', 0]])) + ellipse(60, 6, 380, 34, doc.rad([[0, '#fff2d8', 0.17], [1, '#fff2d8', 0]])) + ellipse(-150, -10, 210, 22, doc.rad([[0, '#060814', 0.34], [1, '#060814', 0]])));
    for (let i = 0; i < 340; i++) { const x = r() * BW, y = r() * by(-7.5), q = 0.7 + r() ** 3 * 2.4; s += circle(x, y, q, r() < 0.2 ? '#ffe9c4' : '#eaf2ff', `opacity="${(0.25 + r() * 0.7).toFixed(2)}"`); }
    for (let i = 0; i < 26; i++) { const x = r() * BW, y = r() * by(-4), q = 5 + r() * 8; s += up(0.4, star(x, y, q, q * 0.2, 4, i % 4 ? '#f4f8ff' : p.b, `opacity="${(0.5 + r() * 0.5).toFixed(2)}"`)); }
    // constellations, measured from the middle of the arch: the kettle, the earring, the long road, the lantern
    const SKY = [[[-12.5, 9.2], [-10.6, 10.6], [-8.6, 9.9], [-8.9, 7.6], [-11.6, 7.2], [-12.5, 9.2], null, [-8.6, 9.9], [-7.0, 11.2]], [[9.2, 11.8], [10.7, 10.7], [10.3, 8.9], [8.6, 8.6], [7.8, 10.1], [9.2, 11.8], [9.6, 13.5]], [[-15.3, 3.6], [-14.0, 1.3], [-15.5, -1.3], [-14.2, -3.8], [-15.6, -6.0]], [[15.9, 1.9], [14.6, 0.1], [15.4, -2.1], [16.9, -0.9], [15.9, 1.9], [16.3, 3.6]]];
    for (const c of SKY) { let d = '', pen = false; for (const q of c) { if (!q) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${P(q[0], q[1] + L.CY)}`; pen = true; } s += up(0.2, stroke(d, hexA(p.a, 0.42), 1.8, 'stroke-dasharray="2 5"')); for (const q of c) if (q) s += circle(bx(q[0]), by(q[1] + L.CY), 9, doc.rad([[0, '#ffffff', 0.5], [1, '#9fd8ff', 0]])) + up(0.55, circle(bx(q[0]), by(q[1] + L.CY), 3.3, '#ffffff')); }
    // a thin moon, and one star on its way down
    s += at(bx(13.0), by(L.CY + 8.2), -34, 1, circle(0, 0, 2.6 * cm, doc.rad([[0, '#fff4d6', 0.30], [0.5, '#fff4d6', 0.10], [1, '#fff4d6', 0]])) + up(0.6, path(`M0,${-1.25 * cm} A${1.25 * cm} ${1.25 * cm} 0 1 1 0,${1.25 * cm} A${0.74 * cm} ${1.25 * cm} 0 1 0 0,${-1.25 * cm}Z`, doc.lin([[0, '#fffbea'], [1, '#f1dca6']], 0, 0, 1, 1))));
    s += up(0.3, path(`M${P(-6.4, L.CY + 15.7)} L${P(-11.2, L.CY + 13.55)} L${P(-11.15, L.CY + 13.4)}Z`, doc.lin([[0, '#ffffff', 0], [1, '#ffffff', 0.9]], 0, 0, 1, 1))) + up(0.6, star(bx(-11.2), by(L.CY + 13.5), 9, 2, 4, '#ffffff'));

    // ---- the astrolabe: its limb with a mark for every five minutes, the rete off its centre, the rule laid across
    const ring = (R, wd, a, h = 0.3, col = p.a, o = '') => up(h, circle(bx(cx), by(cy), R * cm, 'none', `stroke="${hexA(col, a)}" stroke-width="${wd}" ${o}`)); let ticks = '', hours = '';
    for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, k = i % 6 ? 0.45 : 1, q = Q => `${n1(bx(cx) + Math.cos(a) * Q * cm)},${n1(by(cy) - Math.sin(a) * Q * cm)}`; if (i % 6) ticks += `M${q(R1 - 1.15 * k)}L${q(R1)}`; else hours += `M${q(R1 - 1.15)}L${q(R1)}`; }
    s += ring(R1, 3, 0.36) + ring(R1 - 1.15, 2, 0.27) + up(0.3, stroke(ticks, hexA(p.a, 0.30), 2)) + up(0.4, stroke(hours, hexA(p.b, 0.46), 3.4)) + ring(R1 * 0.42, 2, 0.20, 0.22, p.a, 'stroke-dasharray="3 9"');
    s += up(0.22, circle(bx(cx - R1 * 0.12), by(cy + R1 * 0.2), R1 * 0.66 * cm, 'none', `stroke="${hexA(p.c, 0.26)}" stroke-width="2.4"`)) + up(0.22, circle(bx(cx + R1 * 0.1), by(cy - R1 * 0.14), R1 * 0.8 * cm, 'none', `stroke="${hexA(p.c, 0.14)}" stroke-width="1.8"`));
    { const a = 0.5, ex = Math.cos(a) * (R1 + 0.5), ey = Math.sin(a) * (R1 + 0.5); s += up(0.26, line(bx(cx - ex), by(cy - ey), bx(cx + ex), by(cy + ey), hexA(p.b, 0.24), 2.6)); for (const k of [-1, 1]) s += up(0.45, at(bx(cx + k * ex), by(cy + k * ey), -a * 57.3 + 45, 1, rect(-7, -7, 14, 14, hexA(p.b, 0.6)))); }

    // ---- the hills, three deep, and the way that goes over them
    const crest = [x => -7.6 + 1.1 * Math.sin(x * 0.21 + 1) + 0.5 * Math.sin(x * 0.5), x => -11.6 + 1.3 * Math.sin(x * 0.17 + 3.2) + 0.4 * Math.sin(x * 0.61 + 1), x => -16.4 + 1.5 * Math.sin(x * 0.14 + 5) + 0.4 * Math.sin(x * 0.7)], tone = [['#1d2f6c', '#13214e'], ['#13304f', '#0c1f3a'], ['#0e2d3c', '#06141c']];
    crest.forEach((f, i) => { const pts = Array.from({ length: 81 }, (_, k) => P(-20 + k * 0.5, f(-20 + k * 0.5))); s += up(0.08 + i * 0.07, path(`M0,${BH} L${pts.join('L')} L${BW},${BH}Z`, doc.lin([[0, tone[i][0], 0.97], [1, tone[i][1], 1]], 0, 0, 0, 1))) + up(0.2 + i * 0.07, stroke(`M${pts.join('L')}`, hexA(p.a, 0.18 + 0.05 * i), 2)); if (i === 0) s += rect(0, by(f(0) - 0.4), BW, 3.2 * cm, doc.lin([[0, '#9fd8ff', 0.10], [1, '#9fd8ff', 0]])); });
    s += up(0.16, stroke(`M${P(17.5, -23.5)} C${P(9, -21)} ${P(14, -18.6)} ${P(8.5, -17.4)}`, hexA('#d7def2', 0.16), 26) + stroke(`M${P(-6.5, -12.9)} C${P(-10, -12.2)} ${P(-7.5, -11.4)} ${P(-11, -10.9)}`, hexA('#d7def2', 0.13), 11) + stroke(`M${P(5, -8.6)} C${P(3.6, -8.3)} ${P(4.6, -7.9)} ${P(3.2, -7.6)}`, hexA('#d7def2', 0.11), 5));
    // drifts of small flowers: fewer and fainter far off
    for (let i = 0; i < 210; i++) { const k = i % 3, x = -19.5 + r() * 39, y = crest[k](x) - 0.35 - r() ** 1.5 * (k === 2 ? 6.4 : 3.5), q = (5 + r() * 4.5) * (0.7 + k * 0.28), c = r() < 0.14 ? p.c : r() < 0.2 ? '#ffffff' : p.a; s += at(bx(x), by(y), r() * 72, 1, flower(q, 5, mix(c, tone[k][0], 0.44 - k * 0.17), mix(p.b, tone[k][0], 0.3 - k * 0.1))); }
    for (let i = 0; i < 90; i++) { const x = r() * BW, y = by(-17.5 - r() * 6), h = 14 + r() * 22, l = (r() - 0.5) * 16; s += up(0.3, stroke(`M${n1(x)},${n1(y)} q${n1(l * 0.2)},${n1(-h * 0.6)} ${n1(l)},${n1(-h)}`, mix('#1f6a5a', '#0d2a3a', r()), 2.4)); }
    for (let i = 0; i < 20; i++) { const x = r() * BW, y = by(-8 - r() * 14); s += circle(x, y, 11, doc.rad([[0, '#fff3b0', 0.42], [1, '#fff3b0', 0]])) + up(0.5, circle(x, y, 2.6, '#fff6c8')); }

    // ---- the glades, where time goes slowly: a hollow of still blue, hours round its rim, flowers round that
    for (const g of glades) { const x = bx(g.x), y = by(g.y), R = g.r * cm;
      s += circle(x, y, R + 2.0 * cm, doc.rad([[0, p.a, 0], [0.60, p.a, 0], [0.76, p.a, 0.26], [1, p.a, 0]])) + up(-0.3, circle(x, y, R, doc.rad([[0, '#0a1630'], [0.7, '#10305a'], [1, '#1c4f86']])));
      for (const k of [0.3, 0.55, 0.8]) s += up(-0.15, circle(x, y, R * k, 'none', `stroke="${hexA(p.a, 0.16)}" stroke-width="2"`));
      s += up(0.55, circle(x, y, R + 0.22 * cm, 'none', `stroke="${p.a}" stroke-width="5" opacity=".8"`)) + up(0.3, circle(x, y, R + 0.62 * cm, 'none', `stroke="${hexA(p.a, 0.35)}" stroke-width="2"`));
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s += up(0.2, line(x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86, x + Math.cos(a) * R * 0.96, y + Math.sin(a) * R * 0.96, hexA(p.a, i % 3 ? 0.4 : 0.85), i % 3 ? 2 : 3.4)); }
      for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * TAU; s += at(x + Math.cos(a) * (R + 0.98 * cm), y + Math.sin(a) * (R + 0.98 * cm), a * 57.3, 1, flower(8.5, 5, i % 5 === 2 ? p.c : p.a, p.b)); } }
    // ---- the spring of the spell: a page-mark round it for every page it takes
    for (const d of dials) { const x = bx(d.x), y = by(d.y), R = (d.r ?? 2.7) * cm; s += circle(x, y, R + 2.2 * cm, doc.rad([[0, p.b, 0.30], [0.55, p.b, 0.16], [1, p.b, 0]])) + up(0.3, circle(x, y, R + 0.45 * cm, 'none', `stroke="${hexA(p.b, 0.6)}" stroke-width="2.4"`));
      for (let i = 0; i < W; i++) { const a = -Math.PI / 2 + (i + 0.5) / W * TAU; s += up(0.6, at(x + Math.cos(a) * (R + 1.45 * cm), y + Math.sin(a) * (R + 1.45 * cm), a * 57.3 + 90, 1, rrect(-5.5, -7.5, 11, 15, 2, i % 3 ? '#f4eedb' : p.c, 'stroke="#3a2c5a" stroke-width="1.2"'))); } }

    // ---- the book, open at the door, and the pages that have got out of it
    { const x0 = bx(att.x), y0 = by(att.y + 0.5), hw = (att.hw + 4.6) * cm, hh = 3.3 * cm, cover = k => `M${-hw - k},${-hh * 0.8} L${hw + k},${-hh * 0.8} L${hw + k},${hh * 1.05} Q0,${hh * 0.85} ${-hw - k},${hh * 1.05}Z`;
      const page = k => `M0,${n1(-hh * 0.9)} C${n1(k * hw * 0.3)},${n1(-hh * 1.18)} ${n1(k * hw * 0.75)},${n1(-hh * 1.12)} ${n1(k * hw)},${n1(-hh * 0.86)} L${n1(k * hw)},${n1(hh * 0.94)} C${n1(k * hw * 0.75)},${n1(hh * 0.7)} ${n1(k * hw * 0.3)},${n1(hh * 0.64)} 0,${n1(hh * 0.9)}Z`;
      let b = circle(0, 0, hw * 1.5, doc.rad([[0, p.c, 0.30], [0.6, p.c, 0.10], [1, p.c, 0]])) + flat(path(cover(12), 'rgba(0,0,0,.5)', 'transform="translate(7 11)"')) + up(0.3, path(cover(10), doc.lin([[0, '#5b3d86'], [1, '#2a1a44']], 0, 0, 0, 1), `stroke="${p.c}" stroke-width="2.5" stroke-linejoin="round"`));
      for (const k of [-1, 1]) { b += up(0.55, path(page(k), doc.lin([[0, k < 0 ? '#7f7c8c' : '#cfc8b6'], [1, k < 0 ? '#c9c2b0' : '#8a8696']], 0, 0, 1, 0), 'stroke="#6f6850" stroke-width="1.6"'));
        for (let i = 0; i < 7; i++) { const yy = -hh * 0.62 + i * hh * 0.2, x1 = k * hw * 0.17, x2 = k * hw * (i % 3 === 2 ? 0.66 : 0.9); b += up(0.42, stroke(`M${n1(x1)},${n1(yy - hh * 0.05)} Q${n1((x1 + x2) / 2)},${n1(yy - hh * 0.15)} ${n1(x2)},${n1(yy - hh * 0.02)}`, hexA('#5a3f9a', 0.55), 2.2, 'stroke-dasharray="14 5 22 6 9 5"')); } }
      b += up(0.2, line(0, -hh * 0.9, 0, hh * 0.9, 'rgba(60,45,30,.6)', 3)) + up(0.5, path(`M${n1(hw * 0.2)},${n1(hh * 0.8)} l0,${n1(hh * 0.52)} l8,-9 l8,9 l0,${n1(-hh * 0.56)}Z`, '#b23a54', 'stroke="#5a1626" stroke-width="1.2"')); s += at(x0, y0, 0, 1, b);
      for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const u = (i + 0.6) / 6.5, x = att.x + k * (att.hw + 3.0 + 5.6 * Math.sin(u * 2.2)), y = att.y + 4.4 + u * 11.2, z = 1 - 0.5 * u; s += up(0.45, at(bx(x), by(y), k * (18 + i * 31), z, rrect(-11, -15, 22, 30, 3, '#f4eedb', `stroke="#6f6850" stroke-width="1.2" opacity="${(0.9 - 0.45 * u).toFixed(2)}"`) + stroke('M-6,-7 h12 M-6,-1 h9 M-6,5 h12', hexA('#5a3f9a', 0.5 - 0.25 * u), 1.6))); } }

    // ---- beds of the pockets: a flower under the two that flower, lamplight round the lantern, old stones beside the last two
    for (const d of pockets) { const x = bx(d.x), y = by(d.y), k = kind(d);
      if (k === 'bloom') s += circle(x, y, 3.1 * cm, doc.rad([[0, p.a, 0.26], [1, p.a, 0]])) + at(x, y + 0.15 * cm, 18, 1, flower(2.15 * cm, 5, mix(p.a, '#17305c', 0.42), '#17305c')) + up(0.3, circle(x, y + 0.15 * cm, 2.45 * cm, 'none', `stroke="${hexA(p.a, 0.4)}" stroke-width="2" stroke-dasharray="2 7"`));
      else if (k === 'lantern') { s += circle(x, y, 3.6 * cm, doc.rad([[0, '#ffcf7a', 0.5], [0.45, '#ffb45a', 0.2], [1, '#ffb45a', 0]])) + up(0.35, circle(x, y, 2.0 * cm, 'none', `stroke="${hexA(p.b, 0.7)}" stroke-width="3"`)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; s += up(0.3, line(x + Math.cos(a) * 2.25 * cm, y + Math.sin(a) * 2.25 * cm, x + Math.cos(a) * (i % 2 ? 2.6 : 2.95) * cm, y + Math.sin(a) * (i % 2 ? 2.6 : 2.95) * cm, hexA(p.b, 0.6), 3)); } }
      else for (const q of [-1, 1]) { const w = 0.95 * cm, h = (q < 0 ? 3.0 : 2.3) * cm, x1 = x + q * 2.0 * cm, y1 = y + 1.15 * cm; s += flat(ellipse(x1 + 4, y1 + 3, w * 0.8, 6, 'rgba(0,0,0,.45)')) + up(0.5, path(`M${n1(x1 - w / 2)},${n1(y1)} L${n1(x1 - w * 0.42)},${n1(y1 - h * 0.8)} Q${n1(x1 - w * 0.2)},${n1(y1 - h * 1.04)} ${n1(x1 + w * 0.16)},${n1(y1 - h)} L${n1(x1 + w * 0.46)},${n1(y1 - h * 0.74)} L${n1(x1 + w / 2)},${n1(y1)}Z`, doc.lin([[0, '#8d97b8'], [0.55, '#4c5677'], [1, '#2a3350']], 0, 0, 1, 0.4), 'stroke="#141a2e" stroke-width="2" stroke-linejoin="round"')) + up(0.62, circle(x1, y1 - h * 0.58, w * 0.2, 'none', `stroke="${hexA(p.a, 0.85)}" stroke-width="2"`) + stroke(`M${n1(x1 - w * 0.16)},${n1(y1 - h * 0.34)} h${n1(w * 0.32)} M${n1(x1 - w * 0.1)},${n1(y1 - h * 0.22)} h${n1(w * 0.2)}`, hexA(p.a, 0.85), 2)) + up(0.3, stroke(`M${n1(x1 - w * 0.6)},${n1(y1)} q${n1(w * 0.6)},-7 ${n1(w * 1.2)},0`, '#1f6a5a', 4)); } }
    return s;
  }, { seed: 2470, stars: 0, waves: false, rings: false, burst: false, mid: { x: cx, y: cy }, labels: { gate: 'PAGE', attacker: 'GRIMOIRE', ...Object.fromEntries(under.map(g => [g.id, ''])) }, signs: [
    ...under.map(g => ({ text: 'PAGE', x: g.x, y: g.y, dy: -2.1, size: 21, col: m.palette.c })),
    ...glades.map(g => ({ text: 'GLADE', x: g.x, y: g.y, dy: g.r + 1.75, size: 17, col: m.palette.a })),
    ...pockets.map(d => ({ text: { bloom: 'BLOOM', lantern: 'LANTERN', stone: 'STONE' }[kind(d)], x: d.x, y: d.y, dy: -2.0, size: 17, col: { bloom: m.palette.a, lantern: m.palette.b, stone: '#b9c4e6' }[kind(d)] }))] }));
};
