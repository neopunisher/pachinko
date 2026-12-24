// CR BIG HUG: a group chat. Every face is drawn here from circles and curves, so no emoji font's artwork is copied
// and the machine looks the same on every computer.
import { Doc, BW, BH, bx, by, BPX, rect, rrect, circle, ellipse, path, stroke, at, star, text, freeSpot, SUITS, up, files } from './lib.mjs';

const INK = '#5a2a0a', RED = '#ff2f55', TEAR = '#4fb8ff', ST = (c, w) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round"`;
const ball = (doc, hi = '#ffe96b', lo = '#ffb300', edge = '#e08a00') => circle(0, 0, 97, doc.rad([[0, hi], [0.55, hi], [1, lo]], 0.42, 0.34, 0.72), ST(edge, 5));
const heart = (x, y, s, fill = RED, rot = 0) => at(x, y, rot, s, path(SUITS.heart, fill));
const eye = (x, y, rx = 11, ry = 17) => ellipse(x, y, rx, ry, INK) + circle(x - rx * 0.3, y - ry * 0.4, rx * 0.35, '#fff', 'opacity=".9"');
const happyEye = x => stroke(`M${x - 21},-12 Q${x},-42 ${x + 21},-12`, INK, 11);
const grin = (w, y, h) => path(`M${-w},${y} Q0,${y + 8} ${w},${y} Q${w * 0.92},${y + h} 0,${y + h} Q${-w * 0.92},${y + h} ${-w},${y}Z`, INK) + path(`M${-w * 0.86},${y + 5} Q0,${y + 12} ${w * 0.86},${y + 5} L${w * 0.8},${y + 18} Q0,${y + 25} ${-w * 0.8},${y + 18}Z`, '#fff') + ellipse(0, y + h - 10, w * 0.45, 10, '#ff5a78');
const blush = () => ellipse(-62, 22, 17, 11, '#ff7a5a', 'opacity=".55"') + ellipse(62, 22, 17, 11, '#ff7a5a', 'opacity=".55"');

// each is drawn round 0,0 in a circle of radius 100
export const FACES = {
  joy: d => ball(d) + happyEye(-38) + happyEye(38) + grin(58, 8, 56) + [-1, 1].map(s => at(s * 70, 14, s * -28, 1, path('M0,-26 C16,2 19,12 0,20 C-19,12 -16,2 0,-26Z', TEAR, ST('#1f86d0', 3)))).join(''),
  hearteyes: d => ball(d) + heart(-38, -16, 0.72, RED, -8) + heart(38, -16, 0.72, RED, 8) + grin(50, 22, 46),
  cool: d => ball(d) + path('M-86,-34 L86,-34 L82,-10 Q70,20 40,18 Q14,16 8,-14 L-8,-14 Q-14,16 -40,18 Q-70,20 -82,-10Z', '#23252e') + path('M-68,-24 L-44,-24 L-60,4 Q-72,-4 -68,-24Z M24,-24 L48,-24 L32,4 Q20,-4 24,-24Z', '#7fd0ff', 'opacity=".75"') + stroke('M-36,44 Q8,72 44,36', INK, 10),
  angry: d => ball(d, '#ff9a5a', '#f0301f', '#b81a10') + stroke('M-66,-34 L-20,-14 M66,-34 L20,-14', INK, 12) + eye(-36, 2, 10, 14) + eye(36, 2, 10, 14) + stroke('M-36,56 Q0,24 36,56', INK, 11),
  zany: d => ball(d) + circle(-38, -20, 29, '#fff', ST(INK, 5)) + circle(-30, -12, 11, INK) + circle(40, -16, 20, '#fff', ST(INK, 5)) + circle(36, -22, 8, INK) + grin(50, 18, 38) + path('M2,40 L38,34 Q48,82 26,86 Q6,86 2,40Z', '#ff5a78', ST('#c8284a', 4)) + stroke('M20,42 L25,68', '#c8284a', 4),
  party: d => at(8, 16, 0, 0.86, ball(d) + happyEye(-34) + happyEye(34) + blush() + stroke('M-6,34 L30,40', INK, 10)) + path('M-74,-26 L-34,-98 L14,-54Z', '#a05cff', ST('#6a2fd0', 4)) + stroke('M-62,-46 L-10,-76', '#ffd23f', 9) + circle(-34, -92, 12, '#ff4f9a') + path('M28,44 L92,24 L96,58Z', '#2fa8ff', ST('#1670c0', 4)) + [[60, -78, '#ff4f9a'], [84, -40, '#5be07a'], [30, -90, '#2fa8ff'], [-88, 18, '#5be07a'], [-76, 58, '#ff4f9a']].map(([x, y, c]) => at(x, y, x, 1, rect(-6, -6, 12, 12, c))).join(''),
  ghost: () => circle(0, 0, 98, '#7b61ff') + path('M-54,70 L-54,-10 C-54,-92 54,-92 54,-10 L54,70 L36,54 L18,72 L0,54 L-18,72 L-36,54Z', '#ffffff', ST('#4a35b8', 5)) + circle(-20, -18, 13, INK) + circle(24, -18, 9, INK) + ellipse(2, 12, 15, 11, INK) + path('M-6,14 L16,14 Q20,44 6,46 Q-8,44 -6,14Z', '#ff5a78'),
  cat: d => circle(0, 0, 98, '#ff8a1f') + path('M-68,-6 L-66,-78 L-28,-52 Q0,-60 28,-52 L66,-78 L68,-6 Q74,66 0,68 Q-74,66 -68,-6Z', d.lin([[0, '#ffe96b'], [1, '#ffb300']]), ST('#b86a00', 5)) + path('M-58,-60 L-56,-34 L-40,-46Z M58,-60 L56,-34 L40,-46Z', '#ff8fa8') + stroke('M-46,-6 Q-30,-28 -14,-6 M14,-6 Q30,-28 46,-6', INK, 8) + path('M-8,10 L8,10 L0,20Z', '#e0325c') + stroke('M0,20 Q-14,42 -28,26 M0,20 Q14,42 28,26', INK, 6) + stroke('M-50,16 L-88,8 M-50,28 L-86,34 M50,16 L88,8 M50,28 L86,34', INK, 4),
};
const poop = d => { const f = d.lin([[0, '#fff0a0'], [0.45, '#ffcb2e'], [1, '#d98a00']]), o = ST('#8f5600', 6); return path('M-14,-88 C34,-84 40,-52 26,-38 C62,-38 68,-2 50,10 C92,10 100,70 62,76 L-62,76 C-100,70 -92,10 -50,10 C-68,-2 -62,-34 -28,-38 C-4,-44 8,-62 -14,-88Z', f, o) + stroke('M-26,-36 Q4,-28 24,-38 M-48,11 Q0,24 48,11', '#b87400', 5) + circle(-24, 0, 15, '#fff') + circle(24, 0, 15, '#fff') + circle(-21, 2, 7, INK) + circle(21, 2, 7, INK) + path('M-32,32 Q0,40 32,32 Q26,62 0,62 Q-26,62 -32,32Z', '#fff', ST(INK, 4)); };
const tulip = () => stroke('M0,92 L0,4', '#2f9e44', 11) + path('M0,84 C-50,70 -56,28 -50,14 C-20,30 -4,52 0,84Z M0,84 C50,70 56,28 50,14 C20,30 4,52 0,84Z', '#3fbf5a', ST('#1f7a34', 4)) + path('M-40,-70 L-16,-46 L0,-84 L16,-46 L40,-70 C52,-20 34,10 0,10 C-34,10 -52,-20 -40,-70Z', '#ff4f9a', ST('#c81f68', 5));
const fire = () => path('M4,-94 C16,-50 66,-30 62,28 C60,70 30,92 0,92 C-34,92 -64,68 -62,26 C-60,-4 -40,-14 -36,-44 C-20,-34 -14,-20 -12,-8 C6,-30 10,-60 4,-94Z', '#ff6a1f', ST('#d03a0a', 5)) + path('M4,-14 C10,10 36,20 34,50 C32,74 16,84 0,84 C-20,84 -34,70 -32,48 C-30,32 -18,28 -14,12 C-4,18 0,24 2,30 C8,16 8,0 4,-14Z', '#ffd23f');
const thumb = d => path('M-20,-4 C2,-24 6,-54 6,-78 C34,-88 42,-46 28,-16 L72,-16 C92,-14 90,12 76,14 C90,20 86,42 70,42 C80,50 74,66 60,66 C66,78 56,86 44,86 L-4,86 Q-16,84 -20,78Z', d.lin([[0, '#ffe96b'], [1, '#ffb300']]), ST('#c87a00', 5)) + rrect(-72, -10, 46, 98, 8, '#2fa8ff', ST('#1670c0', 5));
const pizza = () => path('M-76,-50 Q0,-96 76,-50 L62,-26 Q0,-62 -62,-26Z', '#d98a3a', ST('#8f4f10', 5)) + path('M-62,-28 Q0,-64 62,-28 L0,92Z', '#ffd35a', ST('#c8860a', 5)) + [[-22, -18, 15], [24, -14, 14], [2, 26, 14]].map(([x, y, r]) => circle(x, y, r, '#e0402a', ST('#a81f10', 3))).join('');
const rocket = () => path('M-20,56 L0,98 L20,56Z', '#ff8a1f') + path('M-26,18 L-56,60 L-20,50Z M26,18 L56,60 L20,50Z', RED, ST('#b01030', 4)) + path('M0,-96 C36,-60 34,10 22,56 L-22,56 C-34,10 -36,-60 0,-96Z', '#f4f7ff', ST('#7a86a8', 5)) + path('M0,-96 C16,-80 24,-64 27,-48 L-27,-48 C-24,-64 -16,-80 0,-96Z', RED) + circle(0, -16, 15, '#2fa8ff', ST('#3a4666', 5));
const sheet = (draw, r = 128) => { const d = new Doc(r * 2, r * 2); d.add(at(r, r, 0, r / 102, draw(d))); return d.toString(); };
// chat bubble with its tail at the lower left (or right)
const bubble = (w, h, fill, right) => { const k = right ? 1 : -1; return up(0.45, path(`M${k * (w / 2 - 34)},${h / 2 - 6} L${k * (w / 2 + 12)},${h / 2 + 22} L${k * (w / 2 - 4)},${h / 2 - 34}Z`, fill), rrect(-w / 2, -h / 2, w, h, Math.min(h / 2, 34), fill)); };

export default (m, L) => {
  const p = m.palette, doc = new Doc(), find = id => L.decor.find(d => d.id === id), hug = L.decor.find(d => d.type === 'hane');
  const cx = bx(hug.x), cy = by(hug.y);
  doc.add(rect(0, 0, BW, BH, doc.lin([[0, '#38b6ff'], [0.5, '#9a8cff'], [1, '#ff7cc0']])));
  // chat wallpaper: a quiet pattern of little hearts, stars and smiles
  let tile = ''; for (const [x, y, k] of [[34, 34, 0], [104, 34, 1], [69, 94, 2], [139, 94, 0], [0, 94, 0]]) tile += k === 0 ? heart(x, y, 0.3, 'rgba(255,255,255,.20)') : k === 1 ? star(x, y, 15, 6.5, 5, 'rgba(255,255,255,.20)') : circle(x, y, 14, 'none', 'stroke="rgba(255,255,255,.22)" stroke-width="4"') + stroke(`M${x - 7},${y + 3} Q${x},${y + 11} ${x + 7},${y + 3}`, 'rgba(255,255,255,.22)', 3);
  doc.add(up(0.3, rect(0, 0, BW, BH, doc.pattern(140, 120, tile))));
  // love going out from the big face
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; doc.add(up(0.14, path(`M${cx},${cy} L${cx + Math.cos(a) * 1500},${cy + Math.sin(a) * 1500} L${cx + Math.cos(a + 0.17) * 1500},${cy + Math.sin(a + 0.17) * 1500}Z`, 'rgba(255,255,255,.09)'))); }
  doc.add(circle(cx, cy, 330, doc.rad([[0, '#fff', 0.75], [0.6, '#fff3b0', 0.4], [1, '#fff3b0', 0]])));
  // the conversation down both sides
  const chat = [[-12.6, 7.1, 178, 74, 0, ['OMG', '']], [12.6, 7.1, 178, 74, 1, ['GRRR', '']], [-10.7, 14.0, 190, 84, 0, [null, 'hearts']], [11.2, 14.0, 190, 84, 1, [null, 'fire']], [-13.4, -0.6, 190, 84, 0, [null, 'pizza']], [13.6, -0.6, 190, 84, 1, [null, 'rocket']], [-13.8, -8.8, 170, 80, 0, [null, 'thumb']], [13.8, -8.8, 170, 80, 1, ['LOL', '']]];
  const ICON = { hearts: () => heart(0, 0, 1.3), fire, pizza, rocket, thumb };
  for (const [x, y, w, h, side, [s, icon]] of chat) doc.add(`<g ${doc.shadow(0, 5, 5, 0.25)}>${at(bx(x), by(y), 0, 1, bubble(w, h, side ? '#2f8bff' : '#ffffff', side), s ? up(0.85, text(s, 0, 2, 40, side ? '#fff' : '#3a3f55')) : up(0.8, [-54, 0, 54].map(dx => at(dx, 0, 0, 0.29, ICON[icon](doc)))))}</g>`);
  // a round badge under every bumper so it reads as a sticker
  for (const d of L.decor) if (d.type === 'popper' || d.type === 'disc') doc.add(up(0.4, circle(bx(d.x), by(d.y), (d.r + 0.55) * BPX, '#fff', `opacity=".9" ${doc.shadow(0, 4, 5, 0.3)}`)));
  // hearts behind the arm-opening pockets, tulips behind the tulips, a road for the golden cart
  for (const id of ['heartL', 'heartR', 'heartC']) { const d = find(id), k = id === 'heartC' ? 3.0 : 2.4; doc.add(`<g ${doc.shadow(0, 5, 5, 0.3)}>${up(0.45, heart(bx(d.x), by(d.y - 0.2), k, '#fff'))}${up(0.8, heart(bx(d.x), by(d.y - 0.2), k * 0.86, RED))}</g>`); }
  for (const id of ['tulipL', 'tulipR']) { const d = find(id); doc.add(up(0.65, at(bx(d.x), by(d.y - 1.7), 0, 1.3, tulip()))); }
  const c = find('lucky'), rw = (c.run + 2.6) * BPX; doc.add(up(0.35, rrect(bx(c.x) - rw, by(c.y + 1.4), rw * 2, 4.2 * BPX, 40, '#fff', `opacity=".85" ${doc.shadow(0, 5, 6, 0.25)}`)));
  for (let i = -3; i <= 3; i++) doc.add(up(0.8, star(bx(c.x + i * 1.9), by(c.y - 0.1 + (i % 2 ? 0.45 : 0)), 17, 6, 4, '#ffc21f')));
  // labels, each in the nearest free spot
  const placed = [], label = (s, d, dy, size, col) => { const w = s.length * size * 0.74 / BPX, h = size * 0.8 / BPX, [x, y] = freeSpot(L, d.x, d.y + dy, w, h, { avoid: placed, reach: 2.5 }); placed.push([x, y, w / 2, h / 2]); doc.add(up(1, text(s, bx(x), by(y), size, '#fff', { stroke: col, sw: 9 }))); };
  label('HUG', find('heartC'), -2.5, 30, '#d01850'); label('HUG', find('heartL'), -2.5, 28, '#d01850'); label('HUG', find('heartR'), -2.5, 28, '#d01850');
  label('LUCKY!', c, -3.3, 30, '#b87400');
  doc.add(up(1, text('BIG HUG', BW / 2, by(21.2), 34, '#fff', { stroke: '#d01850', sw: 10, spacing: 4 })));
  // launch lane, shaded
  const R = 18.65 * BPX, X = bx(0), Y = by(L.CY), a1 = Math.PI * 1.29;
  doc.add(stroke(`M${bx(-18.65)},${by(-23)} L${bx(-18.65)},${Y} A${R} ${R} 0 0 1 ${(X + Math.cos(a1) * R).toFixed(1)},${(Y + Math.sin(a1) * R).toFixed(1)}`, 'rgba(30,20,90,.42)', 1.7 * BPX));

  // Huggy: fills the housing behind the wings (its size comes from the part). The wheel turns in the open mouth.
  const W = (hug.span + 0.7) * 2, top = hug.y + hug.len + 2.9, bot = hug.cy - hug.r - 1.3, H = top - bot, q = 60, hd = new Doc(Math.round(W * q), Math.round(H * q)), px = x => (x - hug.x + W / 2) * q, py = y => (top - y) * q;
  const fy = hug.y + 1.1, fr = W / 2 - 0.12;
  hd.add(path(`M${px(-fr * 0.8)},${py(fy - 3)} Q${px(-3.6)},${py(bot + 0.6)} ${px(0)},${py(bot + 0.1)} Q${px(3.6)},${py(bot + 0.6)} ${px(fr * 0.8)},${py(fy - 3)}Z`, '#ffb300', ST('#e08a00', 14)));
  hd.add(circle(px(0), py(fy), fr * q, hd.rad([[0, '#fff08a'], [0.55, '#ffe04a'], [1, '#ffb300']], 0.45, 0.3, 0.75), ST('#e08a00', 14)));
  for (const s of [-1, 1]) hd.add(stroke(`M${px(s * 2.1 - 1)},${py(fy + 1.5)} Q${px(s * 2.1)},${py(fy + 3.4)} ${px(s * 2.1 + 1)},${py(fy + 1.5)}`, INK, 32), ellipse(px(s * 3.7), py(fy + 0.1), 56, 36, '#ff7a5a', 'opacity=".6"'));
  hd.add(path(`M${px(-3.4)},${py(fy - 0.6)} Q${px(0)},${py(fy - 1.2)} ${px(3.4)},${py(fy - 0.6)} Q${px(3.5)},${py(hug.cy - hug.r - 0.7)} ${px(0)},${py(hug.cy - hug.r - 0.75)} Q${px(-3.5)},${py(hug.cy - hug.r - 0.7)} ${px(-3.4)},${py(fy - 0.6)}Z`, '#5a1020', ST(INK, 12)));
  hd.add(path(`M${px(-3.1)},${py(fy - 0.8)} Q${px(0)},${py(fy - 1.4)} ${px(3.1)},${py(fy - 0.8)} L${px(2.9)},${py(fy - 1.5)} Q${px(0)},${py(fy - 2.1)} ${px(-2.9)},${py(fy - 1.5)}Z`, '#fff'));
  // arm and mitten for the right wing: shoulder at the left, palm up
  const hn = new Doc(564, 264), skin = hn.lin([[0, '#ffe96b'], [1, '#ffb300']]), o = ST('#c87a00', 9);
  hn.add(rrect(12, 62, 380, 92, 46, skin, o), path('M340,60 C360,20 396,8 412,24 C424,38 410,56 404,66 C440,40 520,40 542,84 C560,128 530,190 470,196 C410,202 350,190 334,150Z', skin, o), stroke('M470,58 L462,92 M508,66 L496,100', '#c87a00', 8));
  return {
    ...files('board', doc), 'art/huggy.svg': hd.toString(), 'art/hand.svg': hn.toString(), 'art/poop.svg': sheet(poop),
    'art/tongue.svg': sheet(() => circle(0, 0, 100, '#ff5a78', ST('#c8284a', 6)) + heart(0, 8, 1.7, '#fff')),
    ...Object.fromEntries(Object.entries(FACES).map(([k, f]) => [`art/${k}.svg`, sheet(f)])),
  };
};
