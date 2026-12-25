import { modernBoard } from './modern.mjs';
import { bx, by, BPX, BW, BH, hexA, circle, stroke, path, poly, line, rect, rrect, ngon, text, glowText, up, flat, files, at } from './lib.mjs';
// The standard of the Winter Marshal. Polar night over old ice: the aurora at the top, cracks through the sheet, frost growing in from the
// frame in ferns. In the middle, dark and calm, the ground the crystal grows on: a measuring column with a height gauge up both sides and
// the line it has to reach. Over it the device of the hall, a frost star of six arms over a sabre. Every place is taken from the layout.
export default (m, L) => files('board', modernBoard(m, L, (doc, { p, r }) => {
  const G = L.grow, seed = G.seed, X = x => bx(x).toFixed(1), Y = y => by(y).toFixed(1), P = (x, y) => `${X(x)},${Y(y)}`, f1 = v => v.toFixed(1), decor = t => L.decor.filter(d => d.type === t); let s = '';
  const ICE = '#e9f7ff', PALE = '#bfe3ff', STEEL = '#7fa6c4', NIGHT = '#020710', RED = '#c2183f', TOP = L.CY + 18.2, LEFT = -17.2, RIGHT = 18.4, LOW = -23, pad = 0.55;
  const calm = (x, y, q = 0.7) => x > G.x0 - q && x < G.x1 + q && y > G.y0 - q && y < G.y1 + q; // the ground of the crystal: nothing is printed over it but its own gauge
  // the night: a pale glow over the ground of the crystal, dark toward the frame
  s += rect(0, 0, BW, BH, doc.rad([[0, '#1a5c9c', 0.6], [0.45, '#0c2f5c', 0.36], [1, '#02060d', 0]], bx(seed.x), by(G.y1 + 3), 720)) + rect(0, 0, BW, BH, doc.rad([[0.5, '#000000', 0], [1, '#000000', 0.6]], BW / 2, BH / 2, 820));
  // the aurora: three curtains under the arch, bright at the hem, and the hem is crimson
  for (let k = 0; k < 3; k++) { const y0 = TOP - 2.6 - k * 2.5, amp = 0.8 + k * 0.25, deep = 3.6 + k * 0.7, wave = x => y0 + Math.sin(x * (0.24 + k * 0.05) + k * 2.1) * amp + Math.sin(x * 0.61 + k) * 0.3, xs = Array.from({ length: 49 }, (_, i) => -19 + i * 38 / 48);
    s += up(0.14, path(`M${xs.map(x => P(x, wave(x))).join('L')}L${[...xs].reverse().map(x => P(x, wave(x) + deep)).join('L')}Z`, doc.lin([[0, k === 1 ? '#4f6bff' : '#2f7fe0', 0], [0.6, '#22c7a0', 0.13], [1, '#3fe6a8', 0.34 - k * 0.06]], 0, 0, 0, 1)));
    for (let i = 0; i < 70; i++) { const x = -19 + r() * 38, h = deep * (0.35 + r() * 0.6); s += line(bx(x), by(wave(x)), bx(x + 0.05), by(wave(x) + h), hexA('#8ff5cf', 0.05 + r() * 0.13), 1.6 + r() * 2.2); }
    s += stroke(`M${xs.map(x => P(x, wave(x) - 0.06)).join('L')}`, p.c, 2.4, `opacity="${f1(0.42 - k * 0.1)}"`); }
  // old cracks in the ice: straight runs that turn a little and fork, pressed into the sheet
  { let d = ''; const run = (x, y, a, len, deep) => { d += `M${P(x, y)}`; for (let n = Math.ceil(len / 0.9), i = 0; i < n; i++) { a += (r() - 0.5) * 0.5; const nx = x + Math.cos(a) * 0.9 * (0.6 + r() * 0.8), ny = y + Math.sin(a) * 0.9 * (0.6 + r() * 0.8); if (calm(nx, ny) || ny < LOW || ny > TOP || Math.abs(nx) > 19) return; d += `L${P(nx, ny)}`; x = nx; y = ny; if (deep && r() < 0.3) { run(x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), len * 0.45, deep - 1); d += `M${P(x, y)}`; } } };
    for (let i = 0; i < 30; i++) { const x = -18 + r() * 36, y = LOW + r() * (TOP - LOW); if (!calm(x, y, 1.5)) run(x, y, r() * 6.28, 5 + r() * 9, 2); }
    s += up(-0.32, stroke(d, '#01040a', 3.4, 'opacity=".55"') + stroke(d, '#9fd2ff', 1.2, 'opacity=".34"')); }
  for (let i = 0; i < 150; i++) { const x = -18 + r() * 36, y = LOW + r() * (TOP - LOW); if (!calm(x, y)) s += circle(bx(x), by(y), 1.2 + r() * 2.6, 'none', `stroke="${hexA(PALE, 0.07 + r() * 0.12)}" stroke-width="1"`); } // air in the ice
  // frost: ferns that grow in from the frame, each stem with shorter stems off both sides, and those with theirs
  { let stems = '', fine = ''; const frond = (x, y, a, len, deep) => { let d = `M${P(x, y)}`; const n = Math.max(3, Math.round(len / 0.34)), bend = (r() - 0.5) * 0.9 / n; for (let i = 1; i <= n; i++) { a += bend; const nx = x + Math.cos(a) * len / n, ny = y + Math.sin(a) * len / n; if (calm(nx, ny, 1)) break; d += `L${P(nx, ny)}`; x = nx; y = ny; if (deep && i < n) for (const k of [-1, 1]) fine += frond(x, y, a + k * 1.05, len * (0.44 * (1 - i / n) + 0.07), deep - 1); } return d; };
    const grow = (x, y, a) => { stems += frond(x, y, a + (r() - 0.5) * 0.5, 3.4 + r() * 3.6, 2); };
    for (let a = 0.06; a < Math.PI - 0.05; a += 0.2 + r() * 0.1) grow(Math.cos(a) * 18.2, L.CY + Math.sin(a) * 18.2, a + Math.PI); // from the arch
    for (let y = L.CY - 2; y > LOW + 2; y -= 3.4 + r() * 1.6) { grow(LEFT, y, 0.1); grow(RIGHT, y + 1.3, Math.PI - 0.1); } for (let x = LEFT + 2; x < RIGHT - 1; x += 3.2 + r() * 1.6) if (Math.abs(x - seed.x) > 5.4) grow(x, LOW, Math.PI / 2);
    s += up(0.3, stroke(fine, ICE, 1.25, 'opacity=".46"')) + up(0.42, stroke(stems, ICE, 2.3, 'opacity=".58"')); }
  // the glacier at the foot of the board, left and right of the way out
  for (const k of [-1, 1]) for (let i = 0; i < 9; i++) { const x = seed.x + k * (5.6 + i * 1.5 + r() * 0.5), h = 1.3 + r() * 2.6 + i * 0.12, w = 0.8 + r() * 0.8; if (x < LEFT - 1 || x > RIGHT + 1) continue; s += up(0.22 + r() * 0.2, poly([[bx(x - w), by(LOW - 1.2)], [bx(x - w * 0.2), by(LOW - 1 + h)], [bx(x + w * 0.35), by(LOW - 1 + h * 0.8)], [bx(x + w), by(LOW - 1.2)]], doc.lin([[0, PALE, 0.5], [0.3, '#2c6ea8', 0.5], [1, '#07182c', 0.7]], 0, 0, 0, 1), `stroke="${hexA(ICE, 0.35)}" stroke-width="1.2"`)); }

  // ---------------------------------------------------------------- the ground of the crystal
  const bw = (G.x1 - G.x0 + 2 * pad) * BPX, bh = (G.y1 - G.y0 + 2 * pad) * BPX, x0 = bx(G.x0 - pad), y0 = by(G.y1 + pad), rise = G.line - seed.y;
  s += flat(rrect(x0 + 7, y0 + 10, bw, bh, 16, 'rgba(0,0,0,.45)')) + up(-0.55, rrect(x0, y0, bw, bh, 16, doc.lin([[0, '#030b18', 0.97], [1, NIGHT, 0.97]], 0, 0, 0, 1), `stroke="${hexA(p.a, 0.55)}" stroke-width="3"`)) + up(-0.3, rrect(x0 + 9, y0 + 9, bw - 18, bh - 18, 10, 'none', `stroke="${hexA(PALE, 0.16)}" stroke-width="1.5"`));
  // the measuring column: a shaft on a foot, under where the crystal stands, fluted, fading as it rises
  { const cw = Math.min(3.4, (G.x1 - G.x0) * 0.23), a = seed.x - cw / 2, b = seed.x + cw / 2, foot = seed.y - 0.1, top = G.line;
    s += up(-0.38, path(`M${P(a, foot + 0.9)}L${P(a, top)}L${P(b, top)}L${P(b, foot + 0.9)}Z`, doc.lin([[0, '#3f8fd8', 0.02], [1, '#3f8fd8', 0.15]], 0, 0, 0, 1)));
    for (let i = 0; i <= 4; i++) { const x = a + cw * i / 4; s += up(-0.22, line(bx(x), by(foot + 0.9), bx(x), by(top), hexA(PALE, i % 4 ? 0.09 : 0.26), i % 4 ? 1.2 : 2)); }
    for (let y = foot + 0.9 + 5; y < top - 1; y += 5) s += up(-0.22, line(bx(a), by(y), bx(b), by(y), hexA(PALE, 0.16), 1.4) + line(bx(a), by(y + 0.22), bx(b), by(y + 0.22), hexA(PALE, 0.08), 1.2)); // the joints of its drums
    s += up(-0.2, path(`M${P(a - 0.9, foot)}L${P(a - 0.9, foot + 0.4)}L${P(a - 0.35, foot + 0.4)}L${P(a, foot + 0.9)}L${P(b, foot + 0.9)}L${P(b + 0.35, foot + 0.4)}L${P(b + 0.9, foot + 0.4)}L${P(b + 0.9, foot)}Z`, hexA('#2c6ea8', 0.3), `stroke="${hexA(PALE, 0.4)}" stroke-width="1.6"`)); }
  // the gauge: a mark for every centimetre up both sides, a long one and a figure at every fifth
  for (let h = 0; h <= G.y1 - seed.y - 0.3; h++) { const y = by(seed.y + h), five = h % 5 === 0, l = (five ? 0.95 : 0.42) * BPX, c = hexA(five ? ICE : PALE, five ? 0.75 : 0.4);
    s += up(-0.3, line(bx(G.x0), y, bx(G.x0) + l, y, c, five ? 2.6 : 1.5) + line(bx(G.x1), y, bx(G.x1) - l, y, c, five ? 2.6 : 1.5)); if (five && h && Math.abs(h - rise) > 0.9) s += up(-0.3, text(String(h), bx(G.x0) + l + 6, y, 13, hexA(ICE, 0.6), { anchor: 'start', weight: 700 }) + text(String(h), bx(G.x1) - l - 6, y, 13, hexA(ICE, 0.6), { anchor: 'end', weight: 700 })); }
  for (const x of [G.x0, G.x1]) s += up(-0.3, line(bx(x), by(seed.y), bx(x), by(G.y1 - 0.3), hexA(PALE, 0.5), 2));
  // above the line there is nothing to measure
  for (let i = 0, n = Math.floor((G.x1 - G.x0) / 0.8); i < n; i++) { const x = G.x0 + 0.5 + i * 0.8; s += line(bx(x), by(G.line + 0.25), bx(x + 0.55), by(Math.min(G.y1 - 0.2, G.line + 1.1)), hexA(p.c, 0.16), 1.6); }
  // the socket of the seed
  s += up(-0.45, ngon(bx(seed.x), by(seed.y), 1.55 * BPX, 6, '#01050c', `stroke="${hexA(PALE, 0.6)}" stroke-width="2.4"`)) + up(-0.2, ngon(bx(seed.x), by(seed.y), 1.15 * BPX, 6, 'none', `stroke="${hexA(p.a, 0.35)}" stroke-width="1.4"`));
  // THE LINE
  { const y = by(G.line), a = bx(G.x0 - pad + 0.1), b = bx(G.x1 + pad - 0.1); s += flat(line(a, y, b, y, hexA(p.a, 0.13), 22) + line(a, y, b, y, hexA(p.a, 0.26), 11)) + up(0.55, line(a, y, b, y, '#f6fcff', 4.6)) + up(0.7, poly([[a - 2, y - 11], [a + 15, y], [a - 2, y + 11]], p.c) + poly([[b + 2, y - 11], [b - 15, y], [b + 2, y + 11]], p.c));
    s += up(0.5, glowText(doc, 'THE LINE', bx(G.x0) + 34, y - 17, 15, '#f6fcff', p.a, { anchor: 'start', spacing: 2.5 }) + text(`${f1(rise)}`, bx(G.x1) - 34, y - 17, 13, hexA(ICE, 0.7), { anchor: 'end', weight: 700 })); }

  // ---------------------------------------------------------------- medallions
  const flake = (x, y, R, col, w, o = '') => { let d = ''; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6, c = Math.cos(a), q = Math.sin(a); d += `M${f1(x)},${f1(y)}L${f1(x + c * R)},${f1(y + q * R)}`; for (const [t, l] of [[0.42, 0.3], [0.7, 0.2]]) for (const g of [-1.05, 1.05]) d += `M${f1(x + c * R * t)},${f1(y + q * R * t)}l${f1(Math.cos(a + g) * R * l)},${f1(Math.sin(a + g) * R * l)}`; } return stroke(d, col, w, o); };
  for (const d of decor('pocket')) { const big = m.board.elements.find(e => e.id === d.id)?.pay > 1, R = (big ? 2.5 : 2.0) * BPX, x = bx(d.x), y = by(d.y + 0.3);
    s += flat(circle(x + 4, y + 7, R, 'rgba(0,0,0,.4)')) + up(0.3, circle(x, y, R, doc.rad([[0, '#0f3a66', 0.9], [0.7, '#071c36', 0.92], [1, '#030c18', 0.95]]), `stroke="${hexA(PALE, 0.75)}" stroke-width="3"`)) + up(0.55, circle(x, y, R - 8, 'none', `stroke="${hexA(p.a, 0.5)}" stroke-width="1.6"`));
    if (big) for (let i = 0; i < 12; i++) s += up(0.7, circle(x + Math.cos(i * Math.PI / 6) * (R - 4), y + Math.sin(i * Math.PI / 6) * (R - 4), 2.4, i % 2 ? hexA(ICE, 0.8) : p.c)); s += up(0.45, flake(x, y, R - 15, ICE, 2.2, 'opacity=".5"')); }
  // the FROST gates: a hexagon of ice round each, with a point at every corner
  for (const d of decor('gate')) { const x = bx(d.x), y = by(d.y), R = 2.15 * BPX; s += up(0.2, ngon(x, y, R, 6, hexA('#071d38', 0.94), `stroke="${hexA(ICE, 0.75)}" stroke-width="2.6"`)) + up(0.4, ngon(x, y, R - 9, 6, 'none', `stroke="${hexA(p.a, 0.45)}" stroke-width="1.4"`)); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; s += up(0.6, at(x + Math.cos(a) * R, y + Math.sin(a) * R, a * 57.2958 + 90, 1, poly([[-4, 0], [0, -15], [4, 0], [0, 5]], ICE, 'opacity=".85"'))); } }

  // ---------------------------------------------------------------- the device: a frost star of six arms over a sabre, on a plate, with a rank of spears either side
  { const room = TOP - 1.2 - G.y1, u = Math.min(2.7, room / 2.9) * BPX, ex = bx(seed.x), ey = by(G.y1 + pad + room / 2 - 0.1), steel = doc.lin([[0, '#f2faff'], [0.5, '#a9c9e0'], [1, '#4f7594']], 0, 0, 0, 1), frost = doc.lin([[0, '#ffffff'], [0.6, '#cfeaff'], [1, '#86bfe8']], 0, 0, 0, 1), k = v => f1(v * u);
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const x = ex + side * (2.3 + i * 0.36) * u, h = (1.0 - i * 0.2) * u; s += up(0.4, line(x, ey + 0.95 * u, x, ey - h, hexA(PALE, 0.6), 2.4) + poly([[x - 4.5, ey - h], [x, ey - h - 17], [x + 4.5, ey - h], [x, ey - h + 6]], hexA(ICE, 0.8))); }
    s += flat(at(ex + 5, ey + 9, 0, 1, ngon(0, 0, 1.42 * u, 6, 'rgba(0,0,0,.5)'))) + up(0.35, at(ex, ey, 0, 1, ngon(0, 0, 1.42 * u, 6, doc.lin([[0, '#0f3562'], [1, '#040f20']], 0, 0, 0, 1), `stroke="${PALE}" stroke-width="3.4"`))) + up(0.6, at(ex, ey, 0, 1, ngon(0, 0, 1.24 * u, 6, 'none', `stroke="${hexA(p.a, 0.6)}" stroke-width="1.6"`)));
    // the sabre: a curved blade, a guard with a bow, a crimson grip
    s += up(0.6, at(ex + 0.15 * u, ey + 0.42 * u, -7, 0.82, path(`M${k(-1.5)},${k(-0.11)} Q${k(0.9)},${k(-0.5)} ${k(2.55)},${k(-0.5)} Q${k(0.9)},${k(-0.12)} ${k(-1.5)},${k(0.15)}Z`, steel, 'stroke="#0b1d30" stroke-width="1.6"') + stroke(`M${k(-1.4)},${k(0)} Q${k(0.6)},${k(-0.3)} ${k(1.9)},${k(-0.4)}`, '#35597a', 1.4, 'opacity=".7"')
      + stroke(`M${k(-1.6)},${k(0.3)} Q${k(-2.1)},${k(0.62)} ${k(-2.42)},${k(0.1)}`, STEEL, 3.2) + rrect(-1.69 * u, -0.4 * u, 0.17 * u, 0.8 * u, 3, steel, 'stroke="#0b1d30" stroke-width="1.4"') + rrect(-2.38 * u, -0.115 * u, 0.7 * u, 0.23 * u, 3, RED, 'stroke="#3a0612" stroke-width="1.4"') + circle(-2.46 * u, 0, 0.16 * u, steel, 'stroke="#0b1d30" stroke-width="1.4"')));
    // the star: six long arms, each with two pairs of barbs, and a crimson stone in the middle
    const arm = (len, wd) => `M0,0L${k(wd)},${k(-len * 0.3)}L0,${k(-len)}L${k(-wd)},${k(-len * 0.3)}Z`; let star = '';
    for (let i = 0; i < 6; i++) { let q = path(arm(1.2, 0.13), frost, 'stroke="#2c5a86" stroke-width="1.3"'); for (const [t, l] of [[0.44, 0.4], [0.7, 0.27]]) for (const g of [-60, 60]) q += `<g transform="translate(0 ${k(-1.2 * t)}) rotate(${g})">${path(arm(l, 0.075), frost, 'stroke="#2c5a86" stroke-width="1"')}</g>`; star += `<g transform="rotate(${i * 60})">${q}</g>`; }
    s += flat(at(ex + 3, ey - 0.08 * u + 5, 0, 1, `<g opacity=".45">${star.replace(/fill="url\(#[^"]+\)"/g, 'fill="#000"').replace(/stroke="#2c5a86"/g, 'stroke="#000"')}</g>`)) + up(0.85, at(ex, ey - 0.08 * u, 0, 1, star)) + up(1, at(ex, ey - 0.08 * u, 0, 1, ngon(0, 0, 0.26 * u, 6, '#0b1d30', `stroke="${ICE}" stroke-width="2"`) + ngon(0, 0, 0.14 * u, 4, p.c))); }
  return s;
}, { seed: 2350, stars: 110, waves: false, rings: false, burst: false, labels: { attacker: 'FALL IN', frostL: 'FROST', frostR: 'FROST' } }));
