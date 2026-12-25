import { modernBoard } from './modern.mjs';
import { bx, by, BPX, BW, BH, hexA, circle, ellipse, stroke, path, rect, rrect, line, star, text, at, up, flat, files, SERIF } from './lib.mjs';
// A night sky in blue hour over old parchment: rays run out from the pin of the bell in the three colours, a garland of stars stands over the five lamps,
// each lamp has its name beneath it, quills and ink pots wait at their pockets and the First Amendment is written out above the door
const NAMES = ['RELIGION', 'SPEECH', 'PRESS', 'ASSEMBLY', 'PETITION'];
const WORDS = ['Congress shall make no law respecting an establishment of religion,', 'or prohibiting the free exercise thereof; or abridging the freedom', 'of speech, or of the press; or the right of the people peaceably', 'to assemble, and to petition the Government', 'for a redress of grievances.'];

export default (m, L) => {
  const one = t => L.decor.find(q => q.type === t), bell = one('greatbell') ?? { x: 0.85, y: 10.6 }, lamps = one('freedoms')?.pts ?? [], roll = one('scroll') ?? { x: bell.x, y: -9.4, w: 6.2, h: 3.2 }, door = one('attacker') ?? { x: bell.x, y: -16.2 };
  const signs = [...lamps.map(([x, y], i) => ({ text: NAMES[i], x, y, dy: -1.75, size: 17, col: [m.palette.c, m.palette.b, '#ffffff', m.palette.a, m.palette.b][i] })),
    ...['commons', 'press'].map(t => ({ text: t === 'commons' ? 'THE GREEN' : 'THE PRESS', x: one(t).x, y: one(t).y, dy: -2.3, size: 18, col: m.palette.a })),
    { text: 'PETITION', x: roll.x, y: roll.y, dy: 2.35, size: 18, col: m.palette.a },
    ...L.decor.filter(q => q.type === 'pocket').map(q => ({ text: q.id.startsWith('quill') ? 'QUILL' : 'INK', x: q.x, y: q.y, dy: -1.9, size: 15, col: m.palette.c }))];
  return files('board', modernBoard(m, L, (doc, { p, r }) => {
    const X = v => +bx(v).toFixed(1), Y = v => +by(v).toFixed(1), TAU = Math.PI * 2; let s = '';
    const px = X(bell.x), py = Y(bell.y), wedge = (a, w, R) => `M${px},${py} L${(px + Math.cos(a - w) * R).toFixed(0)},${(py + Math.sin(a - w) * R).toFixed(0)} L${(px + Math.cos(a + w) * R).toFixed(0)},${(py + Math.sin(a + w) * R).toFixed(0)}Z`;
    // ---- the sky, warm low down, and rays of red, white and blue from the pin
    s += rect(0, 0, BW, BH, doc.lin([[0, '#0a1233'], [0.45, '#142457'], [0.72, '#2a2355'], [0.86, '#4a2a44'], [1, p.bg2]]));
    for (let i = 0; i < 36; i++) s += up(i % 2 ? 0.14 : 0.2, path(wedge(i / 36 * TAU + 0.05, 0.043, 1400), hexA([p.b, '#e8ecff', p.c][i % 3], i % 3 === 1 ? 0.075 : 0.13)));
    for (let i = 0; i < 90; i++) { const x = r() * BW, y = r() * BH * 0.72, q = 3 + r() * r() * 9; s += up(0.3, star(x, y, q, q * 0.42, 5, i % 7 === 0 ? p.a : '#dfe6ff', `opacity="${(0.18 + r() * 0.42).toFixed(2)}"`)); }
    // ---- calm and dark where the bell swings, so the bronze reads
    s += circle(px, py + 2.4 * BPX, 7.4 * BPX, doc.rad([[0, '#050816', 0.94], [0.66, '#070b1f', 0.82], [1, '#070b1f', 0]]));
    // the rings its voice makes
    for (let i = 0; i < 4; i++) s += up(0.42 - i * 0.05, circle(px, py, (7.6 + i * 2.5) * BPX, 'none', `stroke="${hexA(p.a, 0.34 - i * 0.07)}" stroke-width="${7 - i}" stroke-dasharray="${60 + i * 20} ${18 + i * 8}"`));
    // ---- a garland of thirteen stars over the lamps
    for (let i = 0; i < 13; i++) { const a = Math.PI * (1.15 + 0.7 * i / 12), R = 12.7 * BPX; s += up(0.8, star(bx(bell.x) + Math.cos(a) * R, by(8.2) + Math.sin(a) * R, i === 6 ? 17 : 11.5, i === 6 ? 7 : 4.8, 5, doc.lin([[0, '#fff1b8'], [1, p.a]]))); }
    // a ring of brass round the place of each lamp
    for (const [x, y] of lamps) { s += circle(X(x), Y(y), 1.55 * BPX, doc.rad([[0, '#000000', 0.55], [0.8, '#000000', 0.35], [1, '#000000', 0]])); s += up(0.85, circle(X(x), Y(y), 1.2 * BPX, 'none', `stroke="${p.a}" stroke-width="4" stroke-dasharray="3 7"`)); }
    // ---- hills and the roofs of the town, low down
    let roofs = `M0,${BH}`; for (let x = 0; x <= BW;) { const w = 34 + r() * 60, h = Y(door.y - 0.6 - r() * 2.2); roofs += ` L${x.toFixed(0)},${h.toFixed(0)} L${(x + w / 2).toFixed(0)},${(h - 14 - r() * 26).toFixed(0)} L${(x + w).toFixed(0)},${h.toFixed(0)}`; x += w; } roofs += ` L${BW},${BH}Z`;
    s += up(0.3, path(roofs, '#0a0f26')); for (let i = 0; i < 46; i++) s += rect(r() * BW, Y(door.y - 2 - r() * 3.6), 6, 9, hexA('#ffcf7a', 0.2 + r() * 0.5));
    // ---- the parchment with the words
    const wy = Y(roll.y - 3.3), ww = 13.6 * BPX;
    s += up(0.55, rrect(px - ww / 2, wy - 24, ww, 5 * 17 + 26, 10, doc.lin([[0, '#e9d8ab', 0.94], [1, '#c3a871', 0.94]]), `stroke="#8a6a30" stroke-width="3"`));
    WORDS.forEach((w, i) => { s += up(0.66, text(w, px, wy - 8 + i * 17, 13.2, '#3a2410', { font: SERIF, style: 'italic', weight: 700 })); });
    // the dark bed of the petition, which is drawn in the round
    s += up(0.25, rrect(X(roll.x) - (roll.w / 2 + 0.55) * BPX, Y(roll.y) - (roll.h / 2 + 0.35) * BPX, (roll.w + 1.1) * BPX, (roll.h + 0.7) * BPX, 14, '#080b1a', `stroke="${hexA(p.a, 0.7)}" stroke-width="3"`));
    // ---- beds for the green and the press, and a ring for each conscience gate
    for (const t of ['commons', 'press']) { const d = one(t); s += ellipse(X(d.x), Y(d.y - 0.2), 3.1 * BPX, 2.2 * BPX, doc.rad([[0, t === 'commons' ? '#1d6b3a' : '#6b5a34', 0.75], [0.7, t === 'commons' ? '#0e3a22' : '#2d2618', 0.55], [1, '#000000', 0]])); }
    for (const d of L.decor.filter(q => q.type === 'gate')) { s += circle(X(d.x), Y(d.y), 2.3 * BPX, doc.rad([[0, p.c, 0.34], [1, p.c, 0]])); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; s += up(0.5, line(X(d.x) + Math.cos(a) * 1.55 * BPX, Y(d.y) + Math.sin(a) * 1.55 * BPX, X(d.x) + Math.cos(a) * (i % 2 ? 1.95 : 2.25) * BPX, Y(d.y) + Math.sin(a) * (i % 2 ? 1.95 : 2.25) * BPX, hexA(p.a, 0.8), 3.5)); } }
    // ---- a quill by each quill pocket and an ink pot by each ink pocket
    const quill = flip => up(0.7, path('M0,0 C14,-18 30,-52 34,-92 C12,-78 -6,-50 -4,-14 Z', doc.lin([[0, '#f4f1e4'], [1, '#b9c4e8']]))) + up(0.85, stroke('M-2,14 C4,-20 18,-56 33,-90', '#7a5a2a', 3.4)) + up(0.75, [0, 1, 2, 3, 4].map(k => stroke(`M${3 + k * 5},${-18 - k * 13} l${flip * -9},-9`, '#7d89b4', 2)).join(''));
    const pot = up(0.7, path('M-17,0 Q-22,22 -14,26 L14,26 Q22,22 17,0 L10,-8 L-10,-8 Z', doc.lin([[0, '#2b3d86'], [1, '#0c1234']]))) + up(0.9, rect(-11, -15, 22, 8, p.a)) + flat(ellipse(-6, 6, 3.5, 9, 'rgba(255,255,255,.35)'));
    for (const d of L.decor.filter(q => q.type === 'pocket')) { const k = d.x < bell.x ? -1 : 1; s += at(X(d.x) + k * 56, Y(d.y) + (d.id.startsWith('quill') ? 20 : -6), k < 0 ? -14 : 14, [k, 1], d.id.startsWith('quill') ? quill(1) : pot); }
    return s;
  }, { seed: 1791, stars: 0, waves: false, rings: false, burst: false, mid: { x: bell.x, y: 3 }, labels: { faithL: 'CONSCIENCE', faithR: 'CONSCIENCE', attacker: 'HEAR YE' }, signs }));
};
