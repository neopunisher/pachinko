import { modernBoard } from './modern.mjs';
import { bx, by, BPX, BW, BH, hexA, circle, stroke, path, poly, line, rect, rrect, up, flat, files, at } from './lib.mjs';
// A mountain at first light, in brush and ink on dark jade. The glass tower (a part of the cabinet, drawn over this) stands on the summit; from its lantern the
// aura runs out over the sky in rings, a crown of nails round the lantern counts what a ball has to take before it wakes, the school's stones stand on the
// near ridge and a sea of cloud lies between. Every place is taken from the board as it is built, so the print follows when the board is tuned
const spot = (m, L) => { const e = m.board.elements.find(q => q.type === 'beacon') ?? { x: 0.85, y: 9.6 }, d = L.decor.find(q => q.type === 'beacon') ?? {}, x = d.x ?? e.x, y = d.y ?? e.y, low = L.sensors.find(q => L.meta?.[q.id]?.role === 'crest'); return { x, y, hw: d.hw ?? e.hw ?? 1.45, top: d.top ?? y + 1.7, foot: d.foot ?? (low ? low.y - 5.7 : y - (e.shaft ?? 7)), N: Math.max(3, Math.min(40, Math.round(e.wake ?? 13))) }; };
export default (m, L) => {
  const { x, y, hw, top, foot, N } = spot(m, L), door = L.decor.find(q => q.type === 'attacker') ?? { x, y: -16.2 }, RC = 3.55; // RC: how far from the lantern the heads of the nails stand
  return files('board', modernBoard(m, L, (doc, { p, r }) => {
    const X = v => bx(v).toFixed(1), Y = v => by(v).toFixed(1), TAU = 2 * Math.PI, f2 = v => v.toFixed(2); let s = '';
    const jag = f => { const a = r() * 9, b = r() * 9, c = r() * 9; return v => 0.56 * (1 - Math.abs(Math.sin(v * f + a))) ** 1.5 + 0.3 * (1 - Math.abs(Math.sin(v * f * 2.17 + b))) + 0.14 * (1 - Math.abs(Math.sin(v * f * 4.9 + c))); }; // a crest with sharp heads, 0 … 1
    const crest = f => { let d = ''; for (let v = -20; v <= 20.01; v += 0.2) d += `${d ? 'L' : 'M'}${X(v)},${Y(f(v))}`; return d; }, land = (f, to, fill, ink, w, h) => { const d = crest(f); return up(h, path(`${d} L${X(20)},${Y(to)} L${X(-20)},${Y(to)}Z`, fill)) + up(h + 0.2, stroke(d, ink, w)); };
    // ---- the heights, from the far ranges to the ridge in front. The summit stands right under the foot of the tower
    const j1 = jag(0.31), j2 = jag(0.47), j3 = jag(0.9), j4 = jag(0.55), heads = [[0, -1.0, 1.5], [-6.9, -4.9, 1.05], [7.6, -5.7, 1.15], [-13.6, -7.6, 0.8], [14.6, -8.6, 0.75]];
    const far = v => foot - 8.4 + 5.2 * j1(v) - 0.1 * Math.abs(v - x), back = v => foot - 10.2 + 4.2 * j2(v + 7), mass = v => Math.max(...heads.map(([hx, hy, k]) => foot + hy - k * Math.abs(v - x - hx) ** 1.12)) + 0.55 * j3(v) - 0.3, near = v => door.y - 4.3 + 0.0165 * (v - door.x) ** 2 + 1.2 * j4(v);
    const sunX = x + 11.6, sunY = Math.max(far(sunX), back(sunX)) + 0.45;
    // ---- the sky: night above, a green dawn low down, the first warm light behind the right-hand range, a few last stars
    s += rect(0, 0, BW, BH, doc.lin([[0, '#030d0d'], [0.34, '#08211e'], [0.6, '#124439'], [0.8, '#0a2622'], [1, p.bg2]]));
    s += rect(0, 0, BW, BH, doc.rad([[0, '#ffb45e', 0.3], [0.4, '#b8643a', 0.13], [1, '#000000', 0]], bx(sunX), by(sunY), 600));
    for (let i = 0; i < 80; i++) { const sx = r() * BW, sy = r() * by(foot + 1.5); s += circle(sx, sy, 0.8 + r() * r() * 2.1, '#dffff0', `opacity="${f2(0.14 + r() * 0.5)}"`); }
    // ---- the aura, in rings that run out from the lantern: jade and gold, violet at the edge. Drawn with a brush that lifts twice on the way round
    const turns = Array.from({ length: 9 }, () => r()), rings = (k, h) => { let q = ''; for (let i = 0, R = 5.4; R < 31; i++, R = R * 1.22 + 1) { const C = TAU * R * BPX; q += up(h * (1 - i * 0.08), circle(bx(x), by(y), R * BPX, 'none', `stroke="${i > 4 ? p.c : i % 2 ? p.b : p.a}" stroke-width="${(5.4 - i * 0.4).toFixed(1)}" stroke-opacity="${f2(Math.max(0.1, 0.56 - i * 0.07) * k)}" stroke-linecap="round" stroke-dasharray="${(C * 0.47).toFixed(0)} ${(C * 0.035).toFixed(0)} ${(C * 0.3).toFixed(0)} ${(C * 0.185).toFixed(0)}" stroke-dashoffset="${(C * turns[i]).toFixed(0)}"`)); } return q; };
    s += circle(bx(x), by(y), 9.5 * BPX, doc.rad([[0, p.a, 0.3], [0.4, p.a, 0.1], [1, p.a, 0]])) + rings(1, 0.34);
    // ---- the sun, and the ranges that stand before it
    s += up(0.2, circle(bx(sunX), by(sunY), 1.15 * BPX, doc.rad([[0, '#ffe9b8', 0.7], [0.7, '#f5bd72', 0.6], [1, '#e08a40', 0.4]])));
    s += land(far, foot - 15, doc.lin([[0, '#1f5a4e', 0.9], [0.5, '#12392f', 0.6], [1, '#0c2622', 0]]), 'rgba(160,236,205,.30)', 2, 0.12) + land(back, foot - 16, doc.lin([[0, '#184a40', 0.92], [0.55, '#0e2f29', 0.65], [1, '#0a2420', 0]]), 'rgba(170,240,210,.34)', 2.2, 0.18);
    // ---- the mountain itself: ink that is strong at the crest and runs out into the mist below; then the strokes of the brush down its faces, warm where they look at the sun
    s += land(mass, foot - 19.5, doc.lin([[0, '#205347', 0.97], [0.45, '#0f2e29', 0.9], [0.8, '#0a211e', 0.5], [1, '#081b19', 0]]), 'rgba(176,246,214,.62)', 3.2, 0.3);
    for (let i = 0; i < 150; i++) { const v = -19.5 + 39 * r(), rise = mass(v + 0.25) - mass(v - 0.25), sun = rise < 0, len = 0.7 + r() * r() * 4.4, lean = (sun ? 1 : -1) * (0.25 + 0.3 * r()), y0 = mass(v) - 0.08 - r() * 0.5; s += up(0.36, stroke(`M${X(v)},${Y(y0)} Q${X(v + lean * len * 0.3)},${Y(y0 - len * 0.55)} ${X(v + lean * len)},${Y(y0 - len)}`, sun ? '#f0cd92' : '#8fe0c8', (1.6 + r() * 4.2).toFixed(1), `opacity="${f2(sun ? 0.07 + r() * 0.2 : 0.05 + r() * 0.15)}"`)); }
    { let d = `M${X(x)},${Y(mass(x))}`; for (let v = x + 0.2; v <= x + 3.61; v += 0.2) d += ` L${X(v)},${Y(mass(v))}`; s += up(0.42, path(`${d} L${X(x + 1.5)},${Y(mass(x + 3.6) + 0.1)} L${X(x + 0.35)},${Y(mass(x) - 2.6)}Z`, doc.lin([[0, '#ffe6b4', 0.5], [1, '#ffe6b4', 0]]))); } // first light on the face of the summit
    // ---- the sea of cloud: a haze over the foot of the mountain and bands of cloud in it, a few wisps higher up
    s += rect(0, by(foot - 9), BW, 10.5 * BPX, doc.lin([[0, '#bff5dc', 0], [0.5, '#bff5dc', 0.17], [1, '#bff5dc', 0]]));
    const band = (cx, cy, w, a) => { let q = ''; for (const [dx, dy, k] of [[0, 0, 1], [-0.2, 0.6, 0.58], [0.24, -0.58, 0.5]]) { const ww = w * k * BPX, hh = 0.48 * BPX, x0 = bx(cx + dx * w) - ww / 2, y0 = by(cy + dy) - hh / 2; q += rrect(x0, y0, ww, hh, hh / 2, `rgba(196,255,228,${f2(a)})`) + line(x0 + hh / 2, y0 + 1.6, x0 + ww - hh / 2, y0 + 1.6, `rgba(238,255,246,${f2(a * 1.7)})`, 1.6); } return up(0.24, q); };
    for (let j = 0; j < 5; j++) for (let v = -21 + r() * 5; v < 21; v += 7 + r() * 6) s += band(v, foot - 11 - j * 1.3 + (r() - 0.5) * 0.5, 5.5 + r() * 6, 0.1 + r() * 0.1);
    for (const [dx, dy, w] of [[-12.2, -3.3, 6], [11.4, -2.2, 5], [-13.6, y - foot + 4.6, 6.5], [13.2, y - foot + 7, 5.5]]) s += band(x + dx, foot + dy, w, 0.075);
    s += rings(0.3, 0.2); // (the rings again, faint, where they pass in front of the heights)
    // ---- the ridge in front, low where the door stands, and on it the stones of the school with the nails in them
    s += land(near, -24, doc.lin([[0, '#0e2a25'], [0.3, '#071714'], [1, '#020807']]), hexA(p.a, 0.42), 2.6, 0.44);
    for (const [dv, h, w, tilt] of [[-15.7, 3.2, 1.2, -5], [-12.5, 2.4, 0.98, 4], [-9.6, 1.9, 0.86, -3], [9.7, 2.0, 0.9, 5], [12.8, 2.7, 1.02, -4], [16.0, 3.3, 1.22, 6]]) { const v = door.x + dv, W = w * BPX, H = h * BPX;
      s += at(bx(v), by(near(v) - 0.25), tilt, 1, up(0.56, poly([[-W / 2, 0], [-W * 0.42, -H * 0.86], [-W * 0.08, -H], [W * 0.4, -H * 0.9], [W / 2, 0]], doc.lin([[0, '#44756a'], [1, '#132722']]), 'stroke="#06100e" stroke-width="2"')), up(0.6, line(W * 0.36, -H * 0.84, W * 0.44, -4, 'rgba(255,214,150,.5)', 2)), up(0.85, Array.from({ length: 4 }, (_, i) => circle(-W * 0.04, -H * (0.2 + 0.17 * i), 2.3, p.a, 'opacity=".8"')))); }
    // ---- the plate the tower stands on: lacquer in a brass edge on a foot of stone, with marks that point the way up
    const brass = doc.lin([[0, '#ffe7a6'], [0.5, '#c9973c'], [1, '#6e4614']], 0, 0, 1, 1), pw = hw + 0.85, y0 = foot - 0.8, y1 = top + 0.3, W = 2 * pw * BPX, H = (y1 - y0) * BPX;
    s += up(0.46, poly([[bx(x - pw - 1.35), by(y0 - 0.95)], [bx(x - pw - 0.45), by(y0 + 0.1)], [bx(x + pw + 0.45), by(y0 + 0.1)], [bx(x + pw + 1.35), by(y0 - 0.95)]], doc.lin([[0, '#3a665b'], [1, '#14302a']]), 'stroke="#c9973c" stroke-width="2.4" stroke-linejoin="round"'));
    s += flat(rrect(bx(x - pw) + 4, by(y1) + 7, W, H, 10, 'rgba(0,0,0,.42)')) + up(0.58, rrect(bx(x - pw), by(y1), W, H, 10, doc.lin([[0, '#143f37'], [0.5, '#081d1a'], [1, '#040e0d']]), `stroke="${brass}" stroke-width="4"`)) + up(0.4, rrect(bx(x - pw) + 7, by(y1) + 7, W - 14, H - 14, 6, 'none', `stroke="${hexA(p.a, 0.45)}" stroke-width="1.5"`));
    for (const k of [-1, 1]) for (let v = y0 + 0.75; v < y1 - 0.5; v += 0.82) s += up(0.74, stroke(`M${X(x + k * (hw + 0.52) - 0.17)},${Y(v - 0.13)} L${X(x + k * (hw + 0.52))},${Y(v + 0.12)} L${X(x + k * (hw + 0.52) + 0.17)},${Y(v - 0.13)}`, p.a, 2.2, `opacity="${f2(0.35 + 0.45 * (v - y0) / (y1 - y0))}"`));
    // ---- the crown round the lantern: one nail for every one a ball must strike before it wakes
    s += up(0.3, circle(bx(x), by(y), (RC - 0.42) * BPX, 'none', `stroke="${hexA(p.b, 0.55)}" stroke-width="2"`));
    const head = doc.rad([[0, '#fff8d8'], [0.45, '#e6b450'], [1, '#7a4c14']], 0.38, 0.34, 0.7);
    for (let i = 0; i < N; i++) { const a = (212 - i * 244 / (N - 1)) * Math.PI / 180, c = Math.cos(a), q = Math.sin(a), at2 = R => [bx(x + c * R), by(y + q * R)]; s += up(0.5, line(...at2(RC + 0.1), ...at2(RC + 0.86), '#cfd8dc', 3, 'opacity=".85"')) + flat(circle(at2(RC)[0] + 1.5, at2(RC)[1] + 2.5, 5.6, 'rgba(0,0,0,.45)')) + up(0.88, circle(...at2(RC), 5.4, head, 'stroke="#3a2408" stroke-width="1"')); }
    // ---- rings of violet round the bumpers, where a ball is struck hardest
    for (const d of L.decor) if (d.type === 'popper') for (const [k, a] of [[0.55, 0.42], [1.15, 0.24], [1.9, 0.12]]) s += up(0.3, circle(bx(d.x), by(d.y), (d.r + k) * BPX, 'none', `stroke="${hexA(p.c, a)}" stroke-width="3"`));
    return s;
  }, { seed: 2311, stars: 0, waves: false, rings: false, burst: false, mid: { x, y: foot }, labels: { attacker: 'THE DOOR' }, signs: [{ text: `${N} NAILS`, x, y: y + RC + 0.9, dy: 1.25, size: 16, col: m.palette.b }, { text: 'AWAKENED', x, y: foot - 1.75, dy: -1.3, size: 16, col: m.palette.a }] }));
};
