// CR BIT QUEST 88: everything is pixel art. The sprites below are the source; each becomes its own SVG in the pack.
import { modernBoard } from './modern.mjs';
import { Doc, BW, BH, by, bx, hexA, rect, pixels, at, up, files } from './lib.mjs';

const K = '#1b1030', PAL = { k: K, s: '#c8d4e8', d: '#7d8aa8', r: '#ff4a5a', f: '#ffd0a8', b: '#3a6cff', y: '#ffd34a', w: '#ffffff', g: '#4fe06a', G: '#1f9a45', R: '#9c1a1a', o: '#ff9a2a', n: '#9a5a22', N: '#5e3410', c: '#4de3ff', C: '#1c8fd0', p: '#ff4fd8', e: '#e8382c' };
export const SPR = {
  hero: ['................', '.....rr.......w.', '....rkkkkk....w.', '...rkssssskk..w.', '...ksssssssk..w.', '...ksdkdkdsk..w.', '...ksffffffk.yyy', '....kssssskk..k.', '..kkbbbbbbbkkfk.', '.ksskbbybbbkffk.', '.kssskbbbbbk....', '.kssskbbbbbk....', '..kkkkbbkbbk....', '.....kdkkdk.....', '.....kdk.kdk....', '....kkkk.kkkk...'],
  slime: ['................', '................', '................', '......kkkk......', '....kkggggkk....', '...kggwggggGk...', '..kgwwgggggGGk..', '..kgggggggggGk..', '.kggwwkggwwkgGk.', '.kggwkkggwkkgGk.', '.kggggggggggGGk.', '.kgggkkkkkgGGGk.', '.kggggggggGGGGk.', '..kgGGGGGGGGGk..', '...kkkkkkkkkk...', '................'],
  dragon: ['..k..........k..', '.kek...kk...kek.', '.keRk.keek.kRek.', '..keRkeeeekRek..', '...keeeeeeeek...', '..keewkeekweek..', '..keekkeekkeek..', '.keeeeeeeeeeeek.', '.keReekeekeeRek.', '.kRReeeeeeeeRRk.', '..kReyyyyyyeRk..', '..kkywkwkwkykk..', '.ook.yyyyyy.k...', 'oowo.kyyyyk.....', '.oo...kkkk......', '................'],
  chest: ['................', '................', '..kkkkkkkkkkkk..', '.knnnnnnnnnnnnk.', '.knyynnnnnnyynk.', '.knnnnnnnnnnnnk.', '.kkkkkkyykkkkkk.', '.kyywyykkyywyyk.', '.kkkkkkyykkkkkk.', '.knnnnnyynnnnnk.', '.knNnnnnnnnnNnk.', '.knNnnnnnnnnNnk.', '.knnnnnnnnnnnnk.', '.kkkkkkkkkkkkkk.', '................', '................'],
  coin: ['..kkkk..', '.kyyyyk.', 'kyywyyyk', 'kywyyyyk', 'kyyyyyyk', 'kyyyyoyk', '.kyyyyk.', '..kkkk..'],
  block: ['kkkkkkkkkkkk', 'kywyyyyyyyok', 'kwyyyyyyyyok', 'kyyykkkkyyok', 'kyykyykkyyok', 'kyyyyykkyyok', 'kyyyykkyyyok', 'kyyyykkyyyok', 'kyyyyyyyyyok', 'kyyyykkyyyok', 'kooooooooook', 'kkkkkkkkkkkk'],
};
// reel symbols 1–8 (odd numbers, the fever symbols, sit at even indexes)
export const SYM = [
  ['.........kk.', '........kwwk', '.......kwwk.', '......kwwk..', '.....kwwk...', '.k..kwwk....', 'kykkwwk.....', '.kykwwk.....', '..kyyk......', '.kykyk......', 'kyk.kyk.....', '.k...k......'],                 // sword
  ['.kkkkkkkkkk.', 'kbbbbwwbbbbk', 'kbbbbwwbbbbk', 'kbbbbwwbbbbk', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', 'kbbbbwwbbbbk', 'kbbbbwwbbbbk', '.kbbbwwbbbk.', '..kbbwwbbk..', '...kbwwbk...', '....kkkk....'], // shield
  ['....kkkk....', '....kwwk....', '...kkkkkk...', '....kwwk....', '...kwwwwk...', '..kwrrrrwk..', '.kwrrrrrrwk.', '.krrwrrrrrk.', '.krrwrrrrrk.', '.krrrrrrrrk.', '..krrrrrrk..', '...kkkkkk...'], // potion
  ['...kkkk.....', '..kyyyyk....', '.kyykkyyk...', '.kyk..kyk...', '.kyykkyyk...', '..kyyyyk....', '...kyyk.....', '...kyyk.....', '...kyykkk...', '...kyyyyk...', '...kyykkk...', '...kyyyyk...'], // key
  ['............', '..kkkkkkkk..', '.kcwccccCCk.', 'kcwccccccCCk', 'kkkkkkkkkkkk', 'kccwcccccCCk', '.kccwccccCk.', '..kccwccCk..', '...kccwCk...', '....kcCk....', '.....kk.....', '............'], // gem
  ['.....kk.....', '....kyyk....', '....kyyk....', 'kkkkkyykkkkk', 'kyyyyyyyyyyk', '.kyyywyyyyk.', '..kyywyyyk..', '..kyyyyyyk..', '.kyyykkyyyk.', '.kyyk..kyyk.', 'kyyk....kyyk', 'kkk......kkk'], // star
  ['............', 'k....kk....k', 'kk..kyyk..kk', 'kyk.kyyk.kyk', 'kyykyyyykyyk', 'kyyyyyyyyyyk', 'kyryyccyyryk', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk', '............'], // crown
  ['............', '..kkk..kkk..', '.krrrkkrrrk.', 'krwwrrrrrrrk', 'krwrrrrrrrrk', 'krrrrrrrrrrk', 'krrrrrrrrrrk', '.krrrrrrrrk.', '..krrrrrrk..', '...krrrrk...', '....krrk....', '.....kk.....'], // heart
];
const sheet = (rows, px = 16) => { const d = new Doc(rows[0].length * px, rows.length * px); d.add(pixels(rows, PAL, px)); return d.toString(); };

export default (m, L) => {
  const sym = new Doc(256 * 8, 256); SYM.forEach((rows, i) => sym.add(at(i * 256 + 20, 20, 0, 1, pixels(rows, PAL, 18))));
  const board = modernBoard(m, L, (doc, { p, r }) => {
    let s = '';
    // dungeon brick field, lighter toward the top
    s += up(0.4, rect(0, 0, BW, BH, doc.pattern(64, 32, rect(0, 0, 64, 32, 'none') + rect(2, 2, 60, 12, 'rgba(255,255,255,.035)') + rect(-30, 18, 60, 12, 'rgba(255,255,255,.03)') + rect(34, 18, 60, 12, 'rgba(255,255,255,.03)'))));
    // pixel clouds, hills, a castle on the horizon
    const px = 14, P2 = { w: 'rgba(255,255,255,.16)', h: hexA(p.b, 0.22), c: hexA(p.a, 0.3), k: 'rgba(10,6,32,.85)', y: hexA(p.c, 0.8), l: hexA(p.c, 0.35) };
    const cloudRows = ['...wwww....', '.wwwwwwww..', 'wwwwwwwwwww', '.wwwwwwwww.'];
    for (let i = 0; i < 9; i++) s += at(r() * BW - 60, 60 + r() * 520, 0, 1, up(0.5, pixels(cloudRows, P2, 10 + ((r() * 3) | 0) * 4)));
    const castle = ['....k.......k.......k....', '...kkk.....kkk.....kkk...', '...kkk.....kkk.....kkk...', '.k.kkk.k.k.kkk.k.k.kkk.k.', '.kkkkkkk.kkkkkkk.kkkkkkk.', '.kkylkkkkkkylkkkkkkylkkk.', '.kkkkkkkkkkkkkkkkkkkkkkk.', '.kkkkkkkkkkylkkkkkkkkkkk.', '.kkkkkkkkkkkkkkkkkkkkkkk.', 'kkkkkkkkkkkkkkkkkkkkkkkkk', 'kkkkkkkkkkkkkkkkkkkkkkkkk'];
    s += up(0.45, at(bx(-17.5), by(-12.5), 0, 1, pixels(castle, P2, px)), at(bx(4.5), by(-13.8), 0, 1, pixels(castle, P2, px + 2)));
    for (let x = 0; x < BW; x += px * 2) { const h = 3 + Math.round(Math.sin(x / 130) * 2 + Math.sin(x / 47) * 1.2); s += rect(x, BH - h * px * 2 - 40, px * 2, h * px * 2 + 40, 'rgba(10,6,32,.7)'); }
    // floating platforms of bricks, strings of coins, hearts
    const brick = ['kkkkkkkk', 'kccccchk', 'kchhhhhk', 'kkkkkkkk'];
    for (const [x, y, n] of [[-16, 12.5, 3], [10.6, 16.6, 3], [-17.2, -6.6, 2], [12.6, -6.2, 3], [-3.6, -17.4, 6]]) for (let i = 0; i < n; i++) s += at(bx(x) + i * 64, by(y), 0, 1, up(0.7, pixels(brick, P2, 8)));
    for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.5; s += at(bx(Math.sin(a) * 9.5) - 16, by(-2.6 - Math.cos(a) * 1.2 + (i - 4) * (i - 4) * 0.22) - 16, 0, 1, up(0.8, pixels(SPR.coin, PAL, 4, 'opacity=".75"'))); }
    for (let i = 0; i < 14; i++) s += at(r() * BW, r() * BH, 0, 1, up(0.55, pixels(SYM[[7, 4, 5][i % 3]], PAL, 4, `opacity="${(0.28 + r() * 0.3).toFixed(2)}"`)));
    for (let i = 0; i < 180; i++) { const q = 6 + ((r() * 2) | 0) * 4; s += rect(Math.round(r() * BW / q) * q, Math.round(r() * BH / q) * q, q, q, hexA([p.a, p.b, p.c, '#ffffff'][(r() * 4) | 0], 0.18 + r() * 0.3)); }
    return s;
  }, { seed: 8088, burst: false, rings: false, waves: false, stars: 0, labels: { attacker: 'HOARD', denchu: '1UP', warp: 'WARP', gate: 'GATE' } });
  return { ...files('board', board), 'art/symbols.svg': sym.toString(), 'art/hero.svg': sheet(SPR.hero), 'art/slime.svg': sheet(SPR.slime), 'art/dragon.svg': sheet(SPR.dragon), 'art/chest.svg': sheet(SPR.chest), 'art/coin.svg': sheet(SPR.coin, 32), 'art/block.svg': sheet(SPR.block, 20) };
};
