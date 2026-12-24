// NIGHT OWL POKER 1974: teal card-table board. The owl crest deals; five spades make the royal flush.
import { antiqueBoard, splash } from './antique.mjs';
import { Doc, BW, BH, bx, by, BPX, rect, rrect, circle, ellipse, stroke, path, at, text, suit, suitColor, SERIF, star, twinkles, line, up, files } from './lib.mjs';

const TEAL = '#12b0a6', DEEP = '#0b6f6b', RED = '#e8452c', GOLD = '#ffd75a', INK = '#16161c', CREAM = '#f7f1dc';
const RANKS = ['10', 'J', 'Q', 'K', 'A'];
// an owl's face: used on the court cards and the crest
const owlFace = (k = 1, crown = '') => `<g transform="scale(${k})">${up(0.62, path('M-62,-30 L-48,-78 L-18,-46 L18,-46 L48,-78 L62,-30 C70,30 40,70 0,74 C-40,70 -70,30 -62,-30Z', '#7a4a22', `stroke="${INK}" stroke-width="5" stroke-linejoin="round"`))}${up(0.72, path('M-40,10 C-30,50 30,50 40,10 C20,26 -20,26 -40,10Z', '#e8c89a'))}${up(0.85, circle(-26, -10, 25, CREAM, `stroke="${INK}" stroke-width="4"`), circle(26, -10, 25, CREAM, `stroke="${INK}" stroke-width="4"`))}${up(0.7, circle(-26, -10, 12, GOLD), circle(26, -10, 12, GOLD), circle(-26, -10, 6, INK), circle(26, -10, 6, INK))}${up(1, path('M-9,8 L9,8 L0,28Z', '#e8862a', `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`))}${crown ? up(0.9, `<g transform="translate(0 24)">${crown}</g>`) : ''}</g>`;
const crownK = path('M-40,-70 L-46,-112 L-22,-90 L0,-122 L22,-90 L46,-112 L40,-70Z', GOLD, `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`) + circle(0, -124, 6, RED);
const crownQ = path('M-36,-70 L-40,-98 L-18,-84 L0,-106 L18,-84 L40,-98 L36,-70Z', GOLD, `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`) + circle(-40, -100, 5, RED) + circle(0, -108, 5, RED) + circle(40, -100, 5, RED);
const capJ = path('M-46,-66 C-40,-104 30,-112 50,-70Z', RED, `stroke="${INK}" stroke-width="4"`) + path('M30,-100 C54,-128 70,-110 62,-92', 'none', `stroke="${GOLD}" stroke-width="7" stroke-linecap="round"`);
// a playing card, w × h, drawn around its centre
function card(rank, kind, w, h, o = {}) {
  const col = suitColor(kind), fs = h * (rank === '10' ? 0.2 : 0.23), face = { K: crownK, Q: crownQ, J: capJ }[rank];
  let s = up(0.5, rrect(-w / 2, -h / 2, w, h, w * 0.09, CREAM, `stroke="${INK}" stroke-width="${o.sw ?? 4}"`)) + rrect(-w / 2 + w * 0.07, -h / 2 + w * 0.07, w * 0.86, h - w * 0.14, w * 0.05, 'none', `stroke="${col}" stroke-width="2" opacity=".5"`);
  for (const sgn of [1, -1]) s += `<g transform="rotate(${sgn > 0 ? 0 : 180})">${up(0.7, text(rank, -w / 2 + w * 0.2, -h / 2 + h * 0.15, fs, col, { font: SERIF }), at(-w / 2 + w * 0.2, -h / 2 + h * 0.31, 0, 1, suit(kind, h * 0.14, col)))}</g>`;
  if (face) s += at(0, h * 0.06, 0, h / 330, owlFace(1, face)); else if (rank === 'A') s += up(0.75, at(0, 0, 0, 1, suit(kind, h * 0.5, col))); else for (const [x, y] of [[-1, -1.5], [1, -1.5], [-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5], [-1, 1.5], [1, 1.5], [0, -1], [0, 1]]) s += up(0.7, at(x * w * 0.17, y * h * 0.15, 0, 1, suit(kind, h * 0.1, col)));
  return s;
}
export default (m, L) => {
  const doc = antiqueBoard(m, L, { seed: 1974, sheet: '#0c5a57', field: TEAL, ring: '#e9dfc2', pinstripe: 'rgba(255,255,255,.35)', title: 'NIGHT OWL POKER', ink: GOLD, band: '#8a1c12', dark: true, varnish: '#06302e', age: 0.8,
    cards: [['THE DEAL', 'A ball under either wing or on the perch opens card tulips. A ball in an open tulip puts that card in your hand.'], ['ROYAL FLUSH', 'Light 10 J Q K A down the right side and the house pays three rounds. 15 balls for every one in.']] },
  ({ doc, r, X, Y }) => {
    let s = '';
    // felt: a quilt of diamonds, sprayed deep toward the foot, and a moonlit patch at the top
    s += up(-0.6, rect(0, 0, BW, BH, doc.pattern(56, 80, path('M28,4 L52,40 L28,76 L4,40Z', 'none', 'stroke="rgba(255,255,255,.13)" stroke-width="2.5"') + circle(28, 40, 3, 'rgba(255,255,255,.14)'))));
    s += splash(r, bx(-2), by(-13), 520, DEEP, 13, `opacity=".75" ${doc.blur(8)}`) + splash(r, bx(-13), by(11), 230, '#0e8f96', 11, `opacity=".7" ${doc.blur(6)}`) + splash(r, bx(2), by(14.5), 300, '#5fd9cf', 12, `opacity=".55" ${doc.blur(7)}`);
    // moon and stars behind the crest
    const C = L.decor.find(d => d.type === 'plate'), cx = bx(C.x), cy = by(C.y);
    s += up(0.3, circle(cx, cy - 30, 190, '#fff3c4', 'opacity=".9"'), circle(cx, cy - 30, 215, 'none', 'stroke="#fff3c4" stroke-width="3" opacity=".5"')) + twinkles(r, 46, BW, by(2), '#fff6d0', 12);
    // suits scattered over the felt, under everything else that is printed
    for (let i = 0; i < 26; i++) { const kind = ['spade', 'heart', 'club', 'diamond'][i % 4], a = r() * 6.28, q = 250 + r() * 270; s += at(X + Math.cos(a) * q, Y + Math.sin(a) * q, r() * 60 - 30, 1, up(0.35, `<g opacity=".5">${suit(kind, 44 + r() * 40, kind === 'heart' || kind === 'diamond' ? '#ff8a70' : '#063f3d')}</g>`)); }
    // a fan of five cards across the middle of the table, behind the card tulips
    for (const d of L.decor) if (d.type === 'wing') { const k = d.id.slice(1), rot = d.x * 1.6; s += at(bx(d.x), by(d.y) + 30, rot, 1, `<g ${doc.shadow(0, 6, 5, 0.35)}>${card(k, 'spade', 150, 214)}</g>`); }
    // chips stacked by the side pockets
    for (const d of L.decor) if (d.type === 'pocket' && d.role === 'side' && d.id.startsWith('side')) for (let k = 0; k < 4; k++) s += up(0.4 + k * 0.12, ellipse(bx(d.x), by(d.y) + 50 - k * 12, 62, 20, k % 2 ? CREAM : RED, `stroke="${INK}" stroke-width="3"`));
    // labels
    for (const d of L.decor) {
      if (d.type === 'pocket' && d.id === 'perch') s += up(0.55, rrect(bx(d.x) - 62, by(d.y - 1.7) - 16, 124, 32, 8, '#8a1c12')) + up(1, text('PERCH', bx(d.x), by(d.y - 1.7), 21, GOLD, { spacing: 4 }));
      if (d.type === 'pocket' && d.id.startsWith('wing')) s += up(0.55, rrect(bx(d.x) - 50, by(d.y - 1.7) - 15, 100, 30, 8, '#8a1c12')) + up(1, text('DEAL', bx(d.x), by(d.y - 1.7), 20, GOLD, { spacing: 4 }));
      if (d.type === 'attacker') s += up(0.55, rrect(bx(d.x) - 98, by(d.y - 2.6) - 18, 256, 36, 10, '#8a1c12', `stroke="${GOLD}" stroke-width="3"`)) + up(1, text('THE HOUSE PAYS', bx(d.x) + 30, by(d.y - 2.6), 18, GOLD, { spacing: 1.5 })); // (a little to the right: the launch rail ends on the left)
      if (d.type === 'lamps') s += up(-0.4, rrect(bx(d.x) - 44, by(d.y + 1.4) - 2, 88, by(d.y + d.dy * (d.items.length - 1) - 1.4) - by(d.y + 1.4) + 4, 10, '#083f3d')) + text('HAND', bx(d.x) + 5, by(d.y + 1.34), 15, GOLD, { spacing: 1, stroke: '#083f3d', sw: 6 });
    }
    return s;
  }, ({ doc, r }) => {
    // the four big cards in the corners of the sheet
    let s = up(-0.5, rect(0, 0, BW, BH, doc.pattern(40, 40, path('M20,2 L38,20 L20,38 L2,20Z', 'none', 'stroke="rgba(255,255,255,.12)" stroke-width="2"'))));
    for (const [x, y, k, kind, rot] of [[-16.6, 20.2, 'Q', 'heart', -9], [16.6, 20.2, 'K', 'spade', 9], [-16.9, -11.2, 'J', 'club', 7], [16.9, -11.2, 'A', 'diamond', -7]]) s += at(bx(x), by(y), rot, 1, `<g ${doc.shadow(0, 6, 6, 0.4)}>${card(k, kind, 190, 268)}</g>`);
    return s;
  });
  const out = files('board', doc);
  // lamp faces (the hand) and the little labels on the card tulips
  for (const k of RANKS) {
    const c = new Doc(300, 350); c.add(at(150, 175, 0, 1, card(k, 'spade', 288, 338, { sw: 6 }))); Object.assign(out, files(`card-${k}`, c));
    const l = new Doc(256, 256); l.add(up(0.4, rrect(20, 8, 216, 240, 22, CREAM, `stroke="${INK}" stroke-width="8"`)), up(0.9, text(k, 128, 92, k === '10' ? 118 : 130, INK, { font: SERIF }), at(128, 194, 0, 1, suit('spade', 92, INK)))); Object.assign(out, files(`label-${k}`, l));
  }
  // the crest: an owl with its wings spread, feathers banded like the old winged crests
  const o = new Doc(840, 600), feather = (i, n, sx) => { const a = -10 + i * (100 / (n - 1)), len = 300 - Math.abs(i - 1.2) * 16, col = [RED, GOLD, '#2a62c8', CREAM, RED, GOLD, '#2a62c8'][i % 7]; return `<g transform="translate(${420 + sx * 96} 270) scale(${sx} 1) rotate(${a - 62})">${up(0.35 + (6 - i) * 0.05, path(`M0,-26 L${len - 40},-34 Q${len + 12},0 ${len - 40},34 L0,26Z`, col, `stroke="${INK}" stroke-width="6" stroke-linejoin="round"`))}${up(0.2, line(20, 0, len - 30, 0, INK, 3, 'opacity=".45"'))}</g>`; };
  for (const sx of [-1, 1]) for (let i = 6; i >= 0; i--) o.add(feather(i, 7, sx));
  o.add(up(0.72, ellipse(420, 330, 150, 200, '#7a4a22', `stroke="${INK}" stroke-width="8"`)), up(0.82, ellipse(420, 380, 98, 132, '#e8c89a')));
  for (let j = 0; j < 4; j++) for (let i = -2; i <= 2; i++) o.add(up(0.7, path(`M${420 + i * 36 + (j % 2) * 18 - 12},${318 + j * 38} q12,18 24,0`, 'none', `stroke="#7a4a22" stroke-width="5" stroke-linecap="round"`)));
  o.add(at(420, 212, 0, 2.05, owlFace(1, crownK)), up(0.75, rrect(300, 520, 240, 54, 14, '#8a1c12', `stroke="${GOLD}" stroke-width="5"`)), up(1, text('NIGHT OWL', 420, 548, 30, GOLD, { spacing: 4 })));
  Object.assign(out, files('owl', o));
  // spinner face: a poker chip
  const ch = new Doc(256, 256); ch.add(circle(128, 128, 126, INK)); for (let i = 0; i < 8; i++) ch.add(up(0.5, `<g transform="rotate(${i * 45} 128 128)">${rect(112, 2, 32, 40, i % 2 ? RED : CREAM)}</g>`)); ch.add(up(0.45, circle(128, 128, 84, CREAM, `stroke="${RED}" stroke-width="8"`)), up(0.9, at(128, 128, 0, 1, suit('spade', 110, INK))));
  Object.assign(out, files('chip', ch));
  return out;
};
