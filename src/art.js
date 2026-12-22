import * as THREE from 'three';

const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Arial Black",Impact,sans-serif';
export const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rnd = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
export function tex(canvas, srgb = true, aniso = 8) {
  const t = new THREE.CanvasTexture(canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
export const BPX = 28; // board pixels per cm
export const bx = x => (x + 20) * BPX, by = y => (24 - y) * BPX;

function glowText(g, text, x, y, size, fill, glow, align = 'center') {
  g.font = `900 ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
  g.shadowColor = glow; g.shadowBlur = size * 0.12; g.fillStyle = fill; g.fillText(text, x, y); g.shadowBlur = 0;
}

// ------------------------------------------------------------------ board paint
function bakeAO(c, layout, k = 1) {
  const g = c.getContext('2d'), OFF = 20000; g.save(); g.shadowOffsetX = OFF; g.shadowColor = `rgba(0,0,0,${0.5 * k})`; g.shadowBlur = 11; g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineCap = 'round';
  for (const q of layout.circs) { g.beginPath(); g.arc(bx(q.x) - OFF, by(q.y), (q.deco ? q.r : 0.2) * BPX, 0, 7); g.fill(); }
  g.shadowBlur = 16; g.lineWidth = 0.5 * BPX; for (const s of layout.segs) { if (s.group || s.hidden) continue; g.beginPath(); g.moveTo(bx(s.ax) - OFF, by(s.ay)); g.lineTo(bx(s.bx) - OFF, by(s.by)); g.stroke(); }
  g.restore(); return c;
}
// The board print is the pack's own art file (machine.json → board.art), drawn to the 40 × 48 cm sheet; contact
// shadows of nails, rails and ornaments are then baked on top. Without art (headless) a plain two-tone sheet is used.
export function boardCanvas(model, layout) {
  const W = 40 * BPX, H = 48 * BPX, c = mkCanvas(W, H), g = c.getContext('2d'), p = model.pal, img = model.art?.[model.manifest?.board?.art];
  if (img) g.drawImage(img, 0, 0, W, H);
  else { const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, p.bg1); grd.addColorStop(1, p.bg2); g.fillStyle = grd; g.fillRect(0, 0, W, H); }
  return bakeAO(c, layout, model.era === 'antique' ? 0.7 : 1);
}
// a line of the machine's story (machine.json → story.lines)
export const storyLine = (model, key, i = 0, fb = '') => { const l = model.story?.lines?.[key]; return l && l.length ? l[i % l.length] : fb; };
// pack art → canvas of a fixed size (svg is rasterised once, so per-frame drawing is cheap)
export function raster(img, w, h) { if (!img) return null; const c = mkCanvas(w, h); c.getContext('2d').drawImage(img, 0, 0, w, h); return c; }
export const packArt = (model, key) => model.art?.[model.artMap?.[key] ?? key] || null;

export function carpet() {
  const c = mkCanvas(512, 512), g = c.getContext('2d'); g.fillStyle = '#1a1030'; g.fillRect(0, 0, 512, 512);
  const cols = ['#6b1d5c', '#1e3a7a', '#a8326b', '#12507a', '#c97b1f'];
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 10 + rnd() * 30; g.strokeStyle = cols[i % 5] + 'aa'; g.lineWidth = 3 + rnd() * 4;
    for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.stroke(); }
  }
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.05})`; g.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function wood(base = '#8a5a2b', planks = 8) {
  const c = mkCanvas(512, 512), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < planks; i++) {
    const x = i * 512 / planks; g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,220,150'},${0.06 + rnd() * 0.1})`; g.fillRect(x, 0, 512 / planks, 512);
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(40,20,5,${rnd() * 0.25})`; g.lineWidth = 1; const gx = x + rnd() * 512 / planks; g.beginPath(); g.moveTo(gx, 0); g.bezierCurveTo(gx + 6, 170, gx - 6, 340, gx, 512); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, 0, 2, 512);
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// low-detail front used in the parlor view: a flat portrait of the full model (10 px/cm, y=34 at the top, 88 cm tall)
export function frontCanvas(model, layout, boardC, cab = '#333') {
  const K = 16, c = mkCanvas(50 * K, 88 * K), g = c.getContext('2d'), p = model.pal, old = model.era === 'antique';
  const X = x => (x + 25) * K, Y = y => (34 - y) * K, rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * K, h * K, r * K); };
  const sty = model.style || {};
  if (old) { g.drawImage(fineWood(sty.wood || '#a8743a', { aged: true }).image, 0, 0, 50 * K, 88 * K); }
  else { const gr = g.createLinearGradient(0, 0, 50 * K, 0); gr.addColorStop(0, '#000'); gr.addColorStop(0.5, cab); gr.addColorStop(1, '#000'); g.fillStyle = cab; g.fillRect(0, 0, 50 * K, 88 * K); g.globalAlpha = 0.35; g.fillStyle = gr; g.fillRect(0, 0, 50 * K, 88 * K); g.globalAlpha = 1; const hl = g.createLinearGradient(0, 0, 0, 30 * K); hl.addColorStop(0, 'rgba(255,255,255,.28)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fillRect(0, 0, 50 * K, 30 * K); }
  // window + board
  const path = () => { g.beginPath(); if (layout.frame === 'round') { g.moveTo(X(-19.5), Y(-24)); g.lineTo(X(-19.5), Y(layout.CY)); g.arc(X(0), Y(layout.CY), 19.5 * K, Math.PI, 0); g.lineTo(X(19.5), Y(-24)); g.closePath(); } else g.rect(X(-20), Y(24), 40 * K, 48 * K); };
  g.save(); path(); g.clip(); g.drawImage(boardC, X(-20), Y(24), 40 * K, 48 * K);
  const sh = g.createLinearGradient(0, Y(24), 0, Y(14)); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(X(-20), Y(24), 40 * K, 12 * K); g.restore();
  g.lineWidth = (old ? 1.1 : 0.8) * K; g.strokeStyle = old ? '#a7a08d' : '#e8ecf2'; path(); g.stroke();
  if (!old) { // LED ring dots
    const n = 96; for (let i = 0; i < n; i++) { const u = i / (n - 1), per = 28 * 2 + Math.PI * 21.2, d = u * per; let x, y; if (d < 28) { x = -21.2; y = -24 + d; } else if (d < 28 + Math.PI * 21.2) { const a = Math.PI - (d - 28) / 21.2; x = Math.cos(a) * 21.2; y = layout.CY + Math.sin(a) * 21.2; } else { x = 21.2; y = layout.CY - (d - 28 - Math.PI * 21.2); } g.fillStyle = p.led[(i >> 2) % p.led.length]; g.shadowColor = g.fillStyle; g.shadowBlur = 6; g.beginPath(); g.arc(X(x), Y(y), 0.36 * K, 0, 7); g.fill(); } g.shadowBlur = 0;
    const lcd = layout.decor.find(d => d.type === 'lcd'); if (lcd) { const lg = g.createLinearGradient(0, Y(lcd.y + lcd.h / 2), 0, Y(lcd.y - lcd.h / 2)); lg.addColorStop(0, p.bg1); lg.addColorStop(1, p.a); g.fillStyle = lg; g.fillRect(X(lcd.x - lcd.w / 2), Y(lcd.y + lcd.h / 2), lcd.w * K, lcd.h * K); g.strokeStyle = '#e8ecf2'; g.lineWidth = 0.6 * K; g.strokeRect(X(lcd.x - lcd.w / 2), Y(lcd.y + lcd.h / 2), lcd.w * K, lcd.h * K); g.fillStyle = '#fff'; g.font = `900 ${2.6 * K}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('7  7  7', X(lcd.x), Y(lcd.y)); }
  }
  // marquee
  g.fillStyle = old ? (sty.accent || '#1d827b') : '#0b0716'; rr(old ? -18 : -15.5, 28, old ? 36 : 31, 4.9, 0.3); g.fill(); g.fillStyle = old ? '#f3ead0' : '#fff'; g.font = `900 ${2.5 * K}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(model.tagline, X(0), Y(30.9)); g.font = `700 ${1.1 * K}px ${FONT}`; g.fillStyle = old ? '#f3ead0' : p.b; g.fillText(model.maker + '  ·  ' + model.name, X(0), Y(28.9));
  // fascia
  g.fillStyle = old ? (sty.enamel || '#e6e0cc') : cab; g.fillRect(0, Y(-26), 50 * K, 28 * K); const fg = g.createLinearGradient(0, Y(-26), 0, Y(-54)); fg.addColorStop(0, 'rgba(255,255,255,.22)'); fg.addColorStop(0.2, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,.4)'); g.fillStyle = fg; g.fillRect(0, Y(-26), 50 * K, 28 * K);
  if (old) { g.fillStyle = sty.accent || '#1f8f88'; g.fillRect(0, Y(-49.6), 50 * K, 3.2 * K); g.fillRect(0, Y(-32.6), 50 * K, 1.6 * K); }
  g.fillStyle = old ? '#d9d3bf' : 'rgba(232,16,44,.85)'; rr(-18.5, -32, 37, 3.6, 0.5); g.fill();
  for (let i = 0; i < 150; i++) { const x = -17 + rnd() * 34, y = -31.4 + rnd() * 2.4; const bg = g.createRadialGradient(X(x) - 2, Y(y) - 2, 0, X(x), Y(y), 0.55 * K); bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#59606c'); g.fillStyle = bg; g.beginPath(); g.arc(X(x), Y(y), 0.55 * K, 0, 7); g.fill(); }
  g.fillStyle = old ? '#1c1a17' : '#0b0c12'; rr(-25, -52.6, 37.6, 19.4, 0.6); g.fill(); g.strokeStyle = old ? '#a7a08d' : '#cfd5de'; g.lineWidth = 0.3 * K; g.stroke();
  g.fillStyle = '#04050a'; rr(-23.5, -40.2, 34.6, 6.5, 0.3); g.fill(); g.fillStyle = old ? '#f4efdc' : '#ffb326'; g.font = `900 ${4 * K}px ${FONT}`; g.textAlign = 'center'; g.fillText(old ? '0 0 0 0 0' : '8 8 8', X(-10), Y(-37));
  for (let i = 0; i < 12; i++) { if (i === 7 || (i < 6 && i % 3)) continue; const col = i % 6, row = (i / 6) | 0, w = i < 6 ? 17.4 : i === 6 ? 11.45 : 5.5; g.fillStyle = old ? (i === 6 ? '#8f2a22' : '#e6dcc0') : (i === 6 ? '#2fe38a' : i === 8 ? '#ffb43a' : '#1b2030'); rr(-23.8 + col * 5.95, -46 - row * 4.9, w, 3.7, 0.4); g.fill(); }
  g.fillStyle = old ? '#bdb6a3' : '#dfe5ee'; g.beginPath(); g.arc(X(20), Y(-41.5), 4.7 * K, 0, 7); g.fill(); g.fillStyle = old ? '#e9e4d2' : '#2a6cff'; g.beginPath(); g.arc(X(20), Y(-41.5), 3.2 * K, 0, 7); g.fill();
  return c;
}

// ------------------------------------------------------------------ LCD (modern machines)
export class LCD {
  constructor(model, w = 704, h = 512) {
    this.model = model; this.c = mkCanvas(w, h); this.g = this.c.getContext('2d'); this.t = 0;
    this.texture = tex(this.c, true); this.state = { phase: 'idle' };
    this.reel = [0, 0, 0]; this.holds = 0; this.mode = 'normal'; this.info = {}; this.flash = 0; this.cut = null; this.msgT = 0; this.msg = '';
    this.W = w; this.H = h; this.acc = 0; this.meter = 0;
    this.sym = raster(packArt(model, 'symbols'), 8 * 160, 160); this.bg = raster(packArt(model, 'screen'), w, h);
  }
  // reel symbol s (0–7): the pack's own symbol art if it has any, else the digit
  symbol(g, s, x, y, size, glow) { if (this.sym) g.drawImage(this.sym, s * 160, 0, 160, 160, x - size * 0.72, y - size * 0.72, size * 1.44, size * 1.44); else glowText(g, String(s + 1), x, y, size, '#fff', glow); }
  startSpin(plan) { this.state = { phase: 'spin', plan, t: 0, stopped: [false, false, false], rtick: 0 }; this.cut = null; }
  win(kind) { this.state = { phase: 'win', t: 0, kind }; }
  round(n, total, count, max, pay) { this.state = { phase: 'round', n, total, count, max, pay, t: this.state.phase === 'round' ? this.state.t : 0 }; }
  end() { this.state = { phase: 'idle' }; }
  say(msg, t = 2) { this.msg = msg; this.msgT = t; }
  update(dt, events) {
    this.t += dt; const s = this.state; this.acc += dt; if (this.msgT > 0) this.msgT -= dt;
    if (s.phase === 'spin') {
      s.t += dt; const pl = s.plan;
      const times = [pl.stopT[0], pl.stopT[1], pl.dur];
      for (let i = 0; i < 3; i++) {
        const spd = (i === 1 && pl.reach && s.t > pl.stopT[1]) ? (s.t < pl.dur - 1.2 ? 9 : 4) : 26;
        if (!s.stopped[i]) {
          if (s.t >= times[i]) { s.stopped[i] = true; this.reel[i] = pl.s[i]; events?.stop?.(i); if (i === 1 && pl.reach) events?.reach?.(); }
          else { this.reel[i] = (this.reel[i] + spd * dt) % 8; s.rtick = (s.rtick || 0) + spd * dt; }
        }
      }
      if (pl.reach === 2 && s.t > pl.stopT[1] + 2.0 && !this.cut) { this.cut = { t: 0, kind: pl.cuts?.[0] || 0 }; events?.cut?.(); }
      if (this.cut) this.cut.t += dt;
      if (s.t >= pl.dur && s.stopped.every(Boolean)) { events?.done?.(pl); }
    } else if (s.phase === 'win' || s.phase === 'round') s.t += dt;
    else for (let i = 0; i < 3; i++) this.reel[i] = (this.reel[i] + (6 + i * 2) * dt) % 8;
  }
  draw() {
    if (this.acc < 1 / 30) return; this.acc = 0;
    const g = this.g, W = this.W, H = this.H, p = this.model.pal, s = this.state, t = this.t, reach = s.phase === 'spin' && s.plan.reach && s.t > s.plan.stopT[1];
    // background
    const gr = g.createLinearGradient(0, 0, 0, H);
    if (s.phase === 'win' || s.phase === 'round') { gr.addColorStop(0, '#5b0a00'); gr.addColorStop(1, '#ff9a00'); }
    else if (reach) { gr.addColorStop(0, '#26000d'); gr.addColorStop(1, '#a0102a'); }
    else { gr.addColorStop(0, p.bg1); gr.addColorStop(1, p.bg2); }
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (this.bg) { g.globalAlpha = s.phase === 'win' || s.phase === 'round' ? 0.45 : reach ? 0.6 : 1; g.drawImage(this.bg, 0, 0); g.globalAlpha = 1; }
    const rays = reach || s.phase === 'win' || s.phase === 'round';
    for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283 + t * (rays ? 0.9 : 0.15); g.fillStyle = `rgba(255,255,255,${rays ? 0.1 : 0.04})`; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 900, a, a + 0.09); g.fill(); }
    // header
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, W, 54);
    glowText(g, this.model.name, 18, 28, 26, '#fff', p.a, 'left');
    glowText(g, this.mode === 'kakuhen' ? 'FEVER MODE' : this.mode === 'support' ? 'TIME SAVING' : 'NORMAL', W - 18, 28, 24, this.mode === 'normal' ? '#9ab' : p.c, p.c, 'right');
    // reels
    if (s.phase !== 'round') {
      const rw = 150, gap = 16, x0 = (W - rw * 3 - gap * 2) / 2, y0 = 150, rh = 190;
      for (let i = 0; i < 3; i++) {
        const x = x0 + i * (rw + gap);
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y0, rw, rh); g.strokeStyle = p.c; g.lineWidth = 3; g.strokeRect(x, y0, rw, rh);
        g.save(); g.beginPath(); g.rect(x, y0, rw, rh); g.clip();
        const stopped = s.phase === 'spin' ? s.stopped[i] : s.phase !== 'idle';
        const pos = stopped ? Math.round(this.reel[i]) % 8 : this.reel[i], base = Math.floor(pos), fr = stopped ? 0 : pos - base;
        for (let k = -1; k <= 1; k++) {
          const sym = ((base - k) % 8 + 8) % 8 + 1, y = y0 + rh / 2 + (k + fr) * 96;
          const hot = sym % 2 ? p.a : p.b; g.globalAlpha = stopped ? (k === 0 ? 1 : 0.28) : 0.9;
          this.symbol(g, sym - 1, x + rw / 2, y, 84, hot);
          g.globalAlpha = 1;
        }
        g.restore();
        if (s.phase === 'win' && Math.floor(t * 8) % 2) { g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(x, y0, rw, rh); }
      }
    }
    if (reach && !this.cut) { const k = 1 + Math.sin(t * 14) * 0.08; g.save(); g.translate(W / 2, 90); g.scale(k, k); glowText(g, s.plan.reach === 2 ? storyLine(this.model, 'superReach', 0, 'SUPER REACH!!') : storyLine(this.model, 'reach', 0, 'REACH'), 0, 0, 40, '#ffe34a', '#f00'); g.restore(); }
    if (this.cut) this.drawCut(g, W, H, p);
    if (s.phase === 'win') { const k = 1 + Math.sin(t * 10) * 0.07; g.save(); g.translate(W / 2, 440); g.scale(k, k); glowText(g, this.model.rules.kakuhenShare && s.kind === 'kakuhen' ? storyLine(this.model, 'fever', 0, 'FEVER!!  大当り') : storyLine(this.model, 'win', 0, 'BONUS  大当り'), 0, 0, 44, '#fff', '#ff0'); g.restore(); }
    if (s.phase === 'round') {
      glowText(g, `ROUND ${s.n} / ${s.total}`, W / 2, 130, 48, '#fff', '#ff0');
      const pct = Math.min(1, s.count / s.max); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(90, 220, W - 180, 44); g.fillStyle = '#35ff8a'; g.fillRect(94, 224, (W - 188) * pct, 36);
      glowText(g, `COUNT ${s.count} / ${s.max}`, W / 2, 242, 30, '#fff', '#000');
      glowText(g, `${s.pay} BALLS`, W / 2, 340, 60, '#fff', '#f70');
      glowText(g, 'ATTACKER OPEN', W / 2, 430, 40, '#ffe34a', '#f00');
    }
    // footer: holds + info
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, H - 46, W, 46);
    for (let i = 0; i < 4; i++) { g.fillStyle = i < this.holds ? p.c : '#222'; g.shadowColor = p.c; g.shadowBlur = i < this.holds ? 14 : 0; g.beginPath(); g.arc(34 + i * 40, H - 23, 12, 0, 7); g.fill(); g.shadowBlur = 0; }
    g.font = `700 22px ${FONT}`; g.fillStyle = '#cfe'; g.textAlign = 'right'; g.fillText(this.info.text || '', W - 18, H - 22);
    if (this.msgT > 0) glowText(g, this.msg, W / 2, H - 80, 34, '#fff', p.b);
    if (s.phase === 'idle' && this.msgT <= 0) glowText(g, storyLine(this.model, 'idle', Math.floor(t / 6), 'INSERT  BALLS'), W / 2, H - 100, 30, '#fff', p.a);
    this.drawMeter(g, W, H, p);
    this.texture.needsUpdate = true;
  }
  // charge meter (machines whose rules have a `charge`): fills from the charge gate, flashes when full
  drawMeter(g, W, H, p) {
    const ch = this.model.rules.charge; if (!ch) return; const n = ch.need, full = this.meter >= 1, x = 16, y = 74, h = 300;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - 6, y - 30, 46, h + 44); glowText(g, ch.label || 'CHARGE', x + 17, y - 14, 13, full ? '#fff' : p.c, p.c);
    for (let i = 0; i < n; i++) { const lit = i < Math.round(this.meter * n), yy = y + h - (i + 1) * (h / n) + 3; g.fillStyle = lit ? (full && Math.floor(this.t * 10) % 2 ? '#fff' : p.c) : 'rgba(255,255,255,.1)'; g.shadowColor = p.c; g.shadowBlur = lit ? 8 : 0; g.fillRect(x, yy, 34, h / n - 6); } g.shadowBlur = 0;
  }
  drawCut(g, W, H, p) {
    const c = this.cut, k = Math.min(1, c.t * 5), fl = Math.floor(c.t * 12) % 2;
    g.fillStyle = fl ? 'rgba(255,40,40,.92)' : 'rgba(255,200,0,.92)'; g.fillRect(0, H * 0.28 - (1 - k) * 100, W, 210);
    g.save(); g.translate(W / 2, H * 0.28 + 105); g.rotate(-0.04);
    glowText(g, storyLine(this.model, 'cut', c.kind, ['激アツ!!', 'チャンス!', 'GET READY!!'][c.kind % 3]), 0, 0, 64 * k, '#fff', '#000'); g.restore();
    if (c.t > 2.2) this.cut = null;
  }
}

// ------------------------------------------------------------------ mechanical digit window (antique)
export class MechWindow {
  constructor(model) { this.c = mkCanvas(256, 96); this.g = this.c.getContext('2d'); this.texture = tex(this.c); this.spin = 0; this.t = 0; this.digits = [1, 2, 3]; this.plan = null; this.flash = 0; }
  startSpin(plan) { this.plan = plan; this.t = 0; this.spin = 1; }
  update(dt, events) {
    if (!this.plan) return; this.t += dt;
    if (this.t >= this.plan.dur) { const pl = this.plan; this.digits = pl.s.map(v => v + 1); this.plan = null; events?.done?.(pl); }
    else { this.tick = (this.tick || 0) + dt; if (this.tick > 0.06) { this.tick = 0; const stops = this.plan.stopT; this.digits = this.digits.map((d, i) => this.t > stops[i] ? this.plan.s[i] + 1 : 1 + Math.floor(Math.random() * 8)); } }
  }
  draw() {
    const g = this.g; g.fillStyle = '#f2d84a'; g.fillRect(0, 0, 256, 96);
    const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#111'; g.font = `900 70px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    this.digits.forEach((d, i) => g.fillText(String(d), 44 + i * 84, 52));
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(86, 0, 3, 96); g.fillRect(170, 0, 3, 96);
    this.texture.needsUpdate = true;
  }
}

// ================================================================== studio-grade detail textures
const rng = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
function dataTex(c, repeat) { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); } return t; }
// chrome ball roughness: mostly mirror, with faint hairline scratches (G channel)
export function ballRough() {
  const c = mkCanvas(512, 256), g = c.getContext('2d'), r = rng(77); g.fillStyle = 'rgb(28,28,28)'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) { const v = 20 + r() * 30; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(r() * 512, r() * 256, 2 + r() * 5, 2 + r() * 5); }
  for (let i = 0; i < 150; i++) { const x = r() * 512, y = r() * 256, a = r() * 6.28, l = 6 + r() * 40, v = 90 + r() * 110; g.strokeStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.4})`; g.lineWidth = 0.6 + r() * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.5); g.stroke(); }
  return dataTex(c);
}
// fine grain used as bump (paint orange-peel, lacquer, plastic)
export function grainTex(repeat = 4, seed = 5, coarse = 0.5) {
  const c = mkCanvas(256, 256), g = c.getContext('2d'), r = rng(seed), id = g.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) { const v = 128 + (r() - 0.5) * 90; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0);
  for (let i = 0; i < 260 * coarse; i++) { const v = r() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.04 + r() * 0.05})`; g.beginPath(); g.arc(r() * 256, r() * 256, 4 + r() * 14, 0, 7); g.fill(); }
  return dataTex(c, repeat);
}
// brushed-metal roughness (horizontal streaks)
export function brushedTex(repeat = 2) {
  const c = mkCanvas(256, 256), g = c.getContext('2d'), r = rng(31); g.fillStyle = 'rgb(120,120,120)'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) { const v = 90 + r() * 110; g.fillStyle = `rgba(${v},${v},${v},.6)`; g.fillRect(0, y, 256, 1); }
  return dataTex(c, repeat);
}
// glass: faint dust specks, wipe smudges and a couple of fingerprints (alpha only matters)
export function glassDirt() {
  const c = mkCanvas(1024, 1024), g = c.getContext('2d'), r = rng(404);
  for (let i = 0; i < 9; i++) { const x = r() * 1024, y = r() * 1024, a = r() * 3; g.save(); g.translate(x, y); g.rotate(a); const gr = g.createRadialGradient(0, 0, 10, 0, 0, 240); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.scale(1.8, 0.45); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 240, 0, 7); g.fill(); g.restore(); }
  for (let k = 0; k < 3; k++) { const x = 200 + r() * 600, y = 500 + r() * 400; g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1.6; for (let j = 4; j < 26; j += 3.4) { g.beginPath(); g.ellipse(x, y, j * 0.8, j, 0.5, 0.4, 5.6); g.stroke(); } }
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.2})`; const s = r() < 0.94 ? 1 : 2; g.fillRect(r() * 1024, r() * 1024, s, s); }
  for (let i = 0; i < 16; i++) { const x = r() * 1024, y = r() * 1024, a = r() * 6.28, l = 20 + r() * 90; g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return tex(c);
}
// soft diagonal window reflection streaks
export function glassSheen() {
  const c = mkCanvas(512, 512), g = c.getContext('2d');
  const band = (p, w, a) => { const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(Math.max(0, p - w), 'rgba(255,255,255,0)'); gr.addColorStop(p, `rgba(255,255,255,${a})`); gr.addColorStop(Math.min(1, p + w), 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); };
  band(0.3, 0.1, 0.5); band(0.42, 0.03, 0.3); band(0.74, 0.07, 0.22);
  const v = g.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = v; g.fillRect(0, 0, 512, 512);
  return tex(c);
}
export function radialTex(stops = [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']], n = 128) {
  const c = mkCanvas(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [p, col] of stops) gr.addColorStop(p, col); g.fillStyle = gr; g.fillRect(0, 0, n, n); return tex(c);
}
// rich wood: long figure, pores, knots, darkened varnish. aged → dents, wear, grime
export function fineWood(base = '#9a6532', { aged = false, seed = 9, w = 1024, h = 1024 } = {}) {
  const c = mkCanvas(w, h), g = c.getContext('2d'), r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = r() * w, ww = 20 + r() * 120; const gr = g.createLinearGradient(x, 0, x + ww, 0); const d = r() < 0.5; gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, d ? `rgba(50,22,4,${0.1 + r() * 0.16})` : `rgba(255,205,130,${0.06 + r() * 0.12})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, 0, ww, h); }
  const knots = []; for (let i = 0; i < 3; i++) knots.push([r() * w, r() * h, 18 + r() * 30]);
  for (let i = 0; i < 520; i++) {
    let x = r() * w; g.strokeStyle = `rgba(${40 + r() * 30},${18 + r() * 14},4,${0.05 + r() * 0.2})`; g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); const ph = r() * 6.28, am = 2 + r() * 7, fq = 0.004 + r() * 0.006;
    for (let y = 0; y <= h; y += 16) { let dx = Math.sin(y * fq + ph) * am; for (const [kx, ky, kr] of knots) { const d = Math.hypot(x - kx, y - ky); if (d < kr * 4) dx += Math.sign(x - kx || 1) * kr * 1.1 * Math.exp(-d * d / (kr * kr * 3)); } y ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y); }
    g.stroke();
  }
  for (const [kx, ky, kr] of knots) { const gr = g.createRadialGradient(kx, ky, 1, kx, ky, kr); gr.addColorStop(0, 'rgba(30,12,2,.75)'); gr.addColorStop(0.6, 'rgba(60,28,6,.35)'); gr.addColorStop(1, 'rgba(60,28,6,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(kx, ky, kr * 0.6, kr, 0, 0, 7); g.fill(); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(30,12,2,${0.08 + r() * 0.2})`; g.fillRect(r() * w, r() * h, 1, 2 + r() * 7); }
  if (aged) {
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, l = 6 + r() * 60, a = r() * 6.28; g.strokeStyle = r() < 0.5 ? `rgba(255,225,170,${0.06 + r() * 0.12})` : `rgba(20,8,0,${0.1 + r() * 0.2})`; g.lineWidth = 0.6 + r() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rr = 30 + r() * 120; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(25,12,3,${0.05 + r() * 0.12})`); gr.addColorStop(1, 'rgba(25,12,3,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(20,8,0,.35)'); e.addColorStop(0.08, 'rgba(20,8,0,0)'); e.addColorStop(0.92, 'rgba(20,8,0,0)'); e.addColorStop(1, 'rgba(20,8,0,.35)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
  }
  const t = tex(c, true, 16); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ------------------------------------------------------------------ fascia ball counter
// modern: 7-segment LED module. antique: mechanical odometer drums.
const SEG = [[1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1, 0, 0, 1], [0, 1, 1, 0, 0, 1, 1], [1, 0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 0, 1, 1]];
export class Counter {
  constructor(model) { this.model = model; this.old = model.era === 'antique'; this.c = mkCanvas(1024, 192); this.g = this.c.getContext('2d'); this.texture = tex(this.c, true, 16); this.key = ''; this.set(0, 0, 0); }
  digit(g, x, y, w, h, n, on, off) {
    const t = w * 0.17, sk = -0.08, hs = (h - t) / 2;
    const seg = (cx, cy, horiz) => { const l = horiz ? w - t * 1.5 : hs - t * 0.5, a = t / 2; g.save(); g.translate(x + cx + (cy - h / 2) * sk, y + cy); if (!horiz) g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(-l / 2 + a, -a); g.lineTo(l / 2 - a, -a); g.lineTo(l / 2, 0); g.lineTo(l / 2 - a, a); g.lineTo(-l / 2 + a, a); g.closePath(); g.fill(); g.restore(); };
    const P = [[w / 2, t / 2, 1], [w - t / 2, t / 2 + hs / 2, 0], [w - t / 2, h - t / 2 - hs / 2, 0], [w / 2, h - t / 2, 1], [t / 2, h - t / 2 - hs / 2, 0], [t / 2, t / 2 + hs / 2, 0], [w / 2, h / 2, 1]];
    P.forEach((p, i) => { const lit = n >= 0 && SEG[n][i]; g.fillStyle = lit ? on : off; g.shadowColor = on; g.shadowBlur = lit ? 7 : 0; seg(p[0], p[1], p[2]); }); g.shadowBlur = 0;
  }
  set(balls, spent, net) {
    const key = balls + '|' + spent + '|' + net; if (key === this.key) return; this.key = key;
    const g = this.g, W = 1024, H = 192, p = this.model.pal, str = String(Math.min(99999, balls)).padStart(5, ' ');
    if (this.old) {
      g.fillStyle = '#181512'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#d8cfae'; g.font = `700 30px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('BALLS', 34, 66); g.font = `500 22px ${FONT}`; g.fillStyle = '#9d957a'; g.fillText('玉 数', 34, 112);
      for (let i = 0; i < 5; i++) {
        const x = 190 + i * 96; const gr = g.createLinearGradient(0, 22, 0, 170); gr.addColorStop(0, '#191612'); gr.addColorStop(0.22, '#d9d2bb'); gr.addColorStop(0.5, '#f4efdc'); gr.addColorStop(0.8, '#cfc7ad'); gr.addColorStop(1, '#17140f'); g.fillStyle = gr; g.fillRect(x, 22, 86, 148);
        g.fillStyle = i === 4 ? '#a3211e' : '#17140f'; g.font = `700 96px Georgia,"Times New Roman",serif`; g.textAlign = 'center'; g.fillText(str[i] === ' ' ? '0' : str[i], x + 43, 100);
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 86, 22, 10, 148);
      }
      g.textAlign = 'right'; g.fillStyle = '#d8cfae'; g.font = `600 26px ${FONT}`; g.fillText('SPENT  ' + '¥' + spent.toLocaleString(), W - 34, 66); g.fillStyle = net >= 0 ? '#9fd08a' : '#e08a7a'; g.fillText('NET  ' + (net >= 0 ? '+' : '−') + '¥' + Math.abs(net).toLocaleString(), W - 34, 116);
    } else {
      g.fillStyle = '#04050a'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,.025)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
      g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `800 28px ${FONT}`; g.fillStyle = p.b; g.fillText('BALLS', 30, 60); g.font = `600 22px ${FONT}`; g.fillStyle = '#6f7f96'; g.fillText('持ち玉', 30, 104); g.fillText('IN TRAY', 30, 138);
      for (let i = 0; i < 5; i++) this.digit(g, 178 + i * 86, 30, 62, 132, str[i] === ' ' ? -1 : +str[i], '#ffb326', 'rgba(255,170,40,.07)');
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(632, 26, 2, 140);
      g.textAlign = 'left'; g.font = `600 22px ${FONT}`; g.fillStyle = '#6f7f96'; g.fillText('SPENT', 660, 56); g.fillText('NET  ¥4/ball', 660, 122);
      g.textAlign = 'right'; g.font = `800 34px ${FONT}`; g.fillStyle = '#e8f0ff'; g.fillText('¥' + spent.toLocaleString(), W - 30, 58); g.fillStyle = net >= 0 ? '#4dffb0' : '#ff6a7a'; g.fillText((net >= 0 ? '+' : '−') + '¥' + Math.abs(net).toLocaleString(), W - 30, 124);
    }
    this.texture.needsUpdate = true;
  }
}
// keycap label for a fascia button
export function keyTex(label, sub, fg = '#fff', bg = '#222', w = 256, h = 144) {
  const c = mkCanvas(w, h), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = sub ? 54 : 62; g.font = `900 ${size}px ${FONT}`; while (g.measureText(label).width > w - 30 && size > 20) { size -= 3; g.font = `900 ${size}px ${FONT}`; }
  g.fillText(label, w / 2, sub ? 56 : 74); if (sub) { g.font = `700 30px ${FONT}`; g.globalAlpha = 0.8; g.fillText(sub, w / 2, 108); g.globalAlpha = 1; }
  return tex(c, true, 8);
}

// ------------------------------------------------------------------ idol LCD: an original chibi character ("Hana") who watches and plays with the balls
function chromeBall(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#dfe6ee'); gr.addColorStop(0.6, '#77808c'); gr.addColorStop(0.85, '#2c3038'); gr.addColorStop(1, '#9aa3b0');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.42, r * 0.22, r * 0.13, -0.6, 0, 7); g.fill();
}
export class IdolLCD extends LCD {
  constructor(model) { super(model); this.look = [0, 0]; this.lookT = [0, 0]; this.emote = null; this.play = null; this.petals = Array.from({ length: 26 }, (_, i) => ({ x: rnd() * 704, y: rnd() * 512, s: 4 + rnd() * 6, p: rnd() * 6 })); this.near = 0; this.cheers = 0; }
  // board-space balls → where she looks; a ball on the roof makes her glance up
  track(sim, d) {
    let best = 1e9, bx_ = 0, by_ = 0; const cx = d.x, cy = d.y + 1.5;
    for (let i = 0; i < sim.n; i++) { const dx = sim.x[i] - cx, dy = sim.y[i] - cy, q = dx * dx + dy * dy; if (q < best) { best = q; bx_ = dx; by_ = dy; } }
    if (best < 1e8) { const l = Math.hypot(bx_, by_) || 1, k = Math.min(1, l / 9); this.lookT = [bx_ / l * k, -by_ / l * k]; this.near = best < 130 ? 1 : 0; } else { this.lookT = [0, 0]; this.near = 0; }
  }
  poke(id, e) {
    if (id === 'stage') this.play = { t: 0, dur: e.delay ?? 0.7, accept: e.accept !== false };
    else if (id === 'start' || id === 'denchu') { this.emote = { kind: 'cheer', t: 0, dur: 0.9 }; this.cheers++; }
    else if (id === 'attacker') this.emote = { kind: 'cheer', t: 0, dur: 0.5 };
    else if (id === 'warp') this.emote = { kind: 'wow', t: 0, dur: 0.8 };
  }
  update(dt, ev) {
    super.update(dt, ev);
    for (let i = 0; i < 2; i++) this.look[i] += (this.lookT[i] - this.look[i]) * Math.min(1, dt * 9);
    if (this.emote && (this.emote.t += dt) > this.emote.dur) this.emote = null;
    if (this.play && (this.play.t += dt) > this.play.dur + 0.35) this.play = null;
  }
  hana(g, cx, cy, S, o) {
    const p = this.model.pal, t = this.t, skin = '#ffe3d2', hair = '#ff7fb6', hairD = '#e0559a', dress = '#fff', line = '#5a2346';
    g.save(); g.translate(cx, cy + o.bob); g.scale(S, S); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = line; g.lineWidth = 3;
    const sway = Math.sin(t * 2.2) * 5 + o.sway;
    // twin tails
    for (const sx of [-1, 1]) { g.fillStyle = hairD; g.beginPath(); g.moveTo(sx * 62, -70); g.bezierCurveTo(sx * 130 + sway, -60, sx * 120 + sway * 1.6, 40, sx * 96 + sway * 2, 96); g.bezierCurveTo(sx * 84 + sway, 50, sx * 76, 0, sx * 52, -30); g.closePath(); g.fill(); g.stroke(); }
    // body: dress + collar
    g.fillStyle = dress; g.beginPath(); g.moveTo(-26, 34); g.lineTo(26, 34); g.lineTo(52, 118); g.quadraticCurveTo(0, 132, -52, 118); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = p.a; g.beginPath(); g.moveTo(-50, 106); g.quadraticCurveTo(0, 122, 50, 106); g.lineTo(52, 118); g.quadraticCurveTo(0, 132, -52, 118); g.closePath(); g.fill();
    g.fillStyle = p.c; g.beginPath(); g.moveTo(0, 44); g.lineTo(-13, 36); g.lineTo(-13, 54); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0, 44); g.lineTo(13, 36); g.lineTo(13, 54); g.closePath(); g.fill();
    // legs
    g.fillStyle = skin; for (const sx of [-1, 1]) { g.beginPath(); g.roundRect(sx * 20 - 8, 118, 16, 30, 7); g.fill(); g.stroke(); g.fillStyle = p.a; g.beginPath(); g.roundRect(sx * 20 - 11, 142, 22, 12, 6); g.fill(); g.stroke(); g.fillStyle = skin; }
    // arms: angle per side (0 = down, 1 = straight up)
    for (const sx of [-1, 1]) { const a = sx < 0 ? o.armL : o.armR, ang = 0.5 + a * 2.3, len = 50, hx = sx * (26 + Math.sin(ang) * len), hy = 44 + Math.cos(ang) * len; g.strokeStyle = line; g.lineWidth = 17; g.beginPath(); g.moveTo(sx * 24, 44); g.lineTo(hx, hy); g.stroke(); g.strokeStyle = skin; g.lineWidth = 12; g.beginPath(); g.moveTo(sx * 24, 44); g.lineTo(hx, hy); g.stroke(); g.strokeStyle = line; g.lineWidth = 3; g.fillStyle = skin; g.beginPath(); g.arc(hx, hy, 9, 0, 7); g.fill(); g.stroke(); }
    // head
    g.fillStyle = skin; g.beginPath(); g.ellipse(0, -28, 66, 62, 0, 0, 7); g.fill(); g.stroke();
    // face
    const ex = o.look[0] * 7, ey = o.look[1] * 6;
    if (o.eyes === 'happy') { g.lineWidth = 5; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 27, -18, 13, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } }
    else if (o.eyes === 'shut') { g.lineWidth = 4; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 27 - 13, -20); g.lineTo(sx * 27 + 13, -20); g.stroke(); } }
    else for (const sx of [-1, 1]) {
      const X = sx * 27, Y = -22, w = o.eyes === 'wide' ? 1.15 : 1; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X, Y, 15 * w, 19 * w, 0, 0, 7); g.fill(); g.lineWidth = 3; g.stroke();
      const ig = g.createLinearGradient(0, Y - 16, 0, Y + 16); ig.addColorStop(0, '#5a1f6a'); ig.addColorStop(1, p.a); g.fillStyle = ig; g.beginPath(); g.ellipse(X + ex, Y + ey + 2, 10.5 * w, 14 * w, 0, 0, 7); g.fill();
      g.fillStyle = '#2a0d33'; g.beginPath(); g.ellipse(X + ex, Y + ey + 2, 5, 7, 0, 0, 7); g.fill();
      if (o.eyes === 'star') { g.fillStyle = '#fff6a8'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + t * 3, r = k % 2 ? 4 : 10; g.lineTo(X + ex + Math.cos(a) * r, Y + ey + 2 + Math.sin(a) * r); } g.closePath(); g.fill(); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(X + ex - 4, Y + ey - 5, 4, 0, 7); g.fill(); g.beginPath(); g.arc(X + ex + 4, Y + ey + 8, 2, 0, 7); g.fill();
      g.lineWidth = 4; g.beginPath(); g.arc(X, Y + 2, 17 * w, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    }
    g.fillStyle = 'rgba(255,120,150,.45)'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 42, 2, 11, 6, 0, 0, 7); g.fill(); }
    g.lineWidth = 3; g.strokeStyle = line;
    if (o.mouth === 'open') { g.fillStyle = '#c2385f'; g.beginPath(); g.moveTo(-11, 10); g.quadraticCurveTo(0, 30, 11, 10); g.closePath(); g.fill(); g.stroke(); }
    else if (o.mouth === 'o') { g.fillStyle = '#c2385f'; g.beginPath(); g.ellipse(0, 15, 6, 8, 0, 0, 7); g.fill(); g.stroke(); }
    else if (o.mouth === 'wavy') { g.beginPath(); g.moveTo(-10, 15); g.quadraticCurveTo(-5, 10, 0, 15); g.quadraticCurveTo(5, 20, 10, 15); g.stroke(); }
    else { g.beginPath(); g.arc(0, 8, 9, 0.2, Math.PI - 0.2); g.stroke(); }
    // fringe + buns + ribbon
    g.fillStyle = hair; g.beginPath(); g.moveTo(-68, -24); g.bezierCurveTo(-78, -104, 78, -104, 68, -24); g.bezierCurveTo(56, -52, 44, -58, 34, -40); g.bezierCurveTo(26, -60, 8, -62, 2, -44); g.bezierCurveTo(-6, -62, -26, -60, -32, -40); g.bezierCurveTo(-44, -58, -58, -50, -68, -24); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(0, -40, 50, Math.PI * 1.2, Math.PI * 1.55); g.stroke(); g.strokeStyle = line; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -88); g.quadraticCurveTo(14 + sway * 0.6, -116, 26 + sway, -104); g.stroke();
    for (const sx of [-1, 1]) { g.fillStyle = p.c; g.beginPath(); g.moveTo(sx * 58, -70); g.lineTo(sx * 82, -86); g.lineTo(sx * 80, -58); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(sx * 58, -70, 6, 0, 7); g.fill(); g.stroke(); }
    if (o.sweat) { g.fillStyle = '#9be7ff'; g.beginPath(); g.moveTo(60, -70); g.quadraticCurveTo(72, -52, 60, -46); g.quadraticCurveTo(48, -52, 60, -70); g.fill(); }
    g.restore();
  }
  draw() {
    if (this.acc < 1 / 30) return; this.acc = 0;
    const g = this.g, W = this.W, H = this.H, p = this.model.pal, s = this.state, t = this.t, reach = s.phase === 'spin' && s.plan.reach && s.t > s.plan.stopT[1], win = s.phase === 'win' || s.phase === 'round';
    // stage backdrop
    const gr = g.createLinearGradient(0, 0, 0, H); if (win) { gr.addColorStop(0, '#ff5fa8'); gr.addColorStop(1, '#ffd36a'); } else if (reach) { gr.addColorStop(0, '#2a0630'); gr.addColorStop(1, '#b01a5a'); } else { gr.addColorStop(0, '#2b1a5e'); gr.addColorStop(0.6, '#b85aa6'); gr.addColorStop(1, '#ffc1d8'); }
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283 + t * (win || reach ? 0.8 : 0.1); g.fillStyle = `rgba(255,255,255,${win ? 0.14 : 0.05})`; g.beginPath(); g.moveTo(W / 2, 250); g.arc(W / 2, 250, 800, a, a + 0.1); g.fill(); }
    g.fillStyle = 'rgba(60,20,70,.55)'; g.beginPath(); g.ellipse(W / 2, 470, 330, 60, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(W / 2, 462, 250, 36, 0, 0, 7); g.fill();
    for (const q of this.petals) { q.y += 1.6 + q.s * 0.12; q.x += Math.sin(t * 1.5 + q.p) * 1.2 - 0.6; if (q.y > H + 10) { q.y = -10; q.x = rnd() * W; } g.fillStyle = 'rgba(255,214,232,.8)'; g.beginPath(); g.ellipse(q.x, q.y, q.s, q.s * 0.55, t * 2 + q.p, 0, 7); g.fill(); }
    // pose
    const o = { bob: Math.sin(t * 2.6) * 3, sway: 0, armL: 0.08, armR: 0.08, look: this.look, eyes: Math.sin(t * 0.9) > 0.985 || Math.sin(t * 2.3 + 1) > 0.995 ? 'shut' : 'open', mouth: 'smile', sweat: false };
    if (this.near) o.mouth = 'o';
    if (reach) { o.eyes = 'wide'; o.mouth = 'wavy'; o.sweat = true; o.armL = o.armR = 0.42 + Math.sin(t * 16) * 0.03; o.bob = Math.sin(t * 20) * 2; }
    if (win) { o.eyes = Math.floor(t * 2) % 2 ? 'star' : 'happy'; o.mouth = 'open'; o.armL = 0.6 + 0.4 * Math.sin(t * 8); o.armR = 0.6 - 0.4 * Math.sin(t * 8); o.bob = -Math.abs(Math.sin(t * 8)) * 26; o.sway = Math.sin(t * 8) * 12; }
    const em = this.emote; if (em && !win) { const k = Math.sin(Math.min(1, em.t / em.dur) * Math.PI); if (em.kind === 'cheer') { o.eyes = 'happy'; o.mouth = 'open'; o.armL = o.armR = 0.2 + k * 0.8; o.bob = -k * 34; } else { o.eyes = 'wide'; o.mouth = 'o'; o.armL = 0.5 * k; } }
    // ball play: a ball that drops through the roof falls in, she catches it overhead and spikes it out the bottom (or heads it back up)
    let ball = null; const pl = this.play, CX = W / 2, CY = 232;
    if (pl) { const u = pl.t / pl.dur;
      if (u < 0.4) { const k = u / 0.4; ball = [CX, -30 + k * k * 122, 0]; o.armL = o.armR = Math.min(1, k * 1.6); o.look = [0, -1]; o.mouth = 'o'; }
      else if (u < 0.75) { const k = (u - 0.4) / 0.35; ball = [CX, 92 - Math.sin(k * Math.PI) * 10, 0]; o.armL = o.armR = 1; o.eyes = 'happy'; o.bob = k * 10; o.mouth = 'open'; }
      else if (pl.accept) { const k = (u - 0.75) / 0.25; ball = [CX + 4, 92 + k * k * 470, 1]; o.armL = o.armR = 1 - k * 1.1 < 0 ? 0 : 1 - k * 1.1; o.bob = 10 - k * 16; o.eyes = 'happy'; o.mouth = 'open'; if (u > 1.05) ball = null; }
      else { const k = (u - 0.75) / 0.25; ball = [CX + k * 60, 92 - k * 190, 0]; o.armL = o.armR = 1; o.bob = -k * 20; o.eyes = 'wide'; o.mouth = 'o'; if (u > 1.05) ball = null; }
    }
    if (ball && !ball[2]) chromeBall(g, ball[0], ball[1], 24);
    this.hana(g, CX, CY, 1.12, o);
    if (ball && ball[2]) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 30; g.lineCap = 'round'; g.beginPath(); g.moveTo(ball[0], Math.max(100, ball[1] - 90)); g.lineTo(ball[0], ball[1]); g.stroke(); chromeBall(g, ball[0], ball[1], 24); }
    // header
    g.fillStyle = 'rgba(20,6,30,.6)'; g.fillRect(0, 0, W, 50);
    glowText(g, this.model.name, 16, 26, 24, '#fff', p.a, 'left');
    glowText(g, this.mode === 'kakuhen' ? 'FEVER MODE' : this.mode === 'support' ? 'TIME SAVING' : 'NORMAL', W - 16, 26, 22, this.mode === 'normal' ? '#e8cfe0' : p.c, p.c, 'right');
    // small reels in a card on the right (kept compact on purpose)
    if (s.phase !== 'round') {
      const rw = 62, gap = 8, x0 = W - 3 * rw - 2 * gap - 22, y0 = 76, rh = 84;
      g.fillStyle = 'rgba(20,6,30,.62)'; g.beginPath(); g.roundRect(x0 - 12, y0 - 12, 3 * rw + 2 * gap + 24, rh + 24, 14); g.fill();
      for (let i = 0; i < 3; i++) {
        const x = x0 + i * (rw + gap); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y0, rw, rh, 8); g.fill();
        g.save(); g.beginPath(); g.rect(x, y0, rw, rh); g.clip();
        const stopped = s.phase === 'spin' ? s.stopped[i] : s.phase !== 'idle', pos = stopped ? Math.round(this.reel[i]) % 8 : this.reel[i], base = Math.floor(pos), fr = stopped ? 0 : pos - base;
        for (let k = -1; k <= 1; k++) { const sym = ((base - k) % 8 + 8) % 8 + 1, y = y0 + rh / 2 + (k + fr) * 64; g.font = `900 52px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = sym === 7 ? '#e0245e' : sym % 2 ? '#c2408a' : '#3a7bd5'; g.fillText(String(sym), x + rw / 2, y + 3); }
        g.restore();
        if (s.phase === 'win' && Math.floor(t * 8) % 2) { g.strokeStyle = p.c; g.lineWidth = 6; g.strokeRect(x, y0, rw, rh); }
      }
    }
    if (reach && !this.cut) { const k = 1 + Math.sin(t * 14) * 0.08; g.save(); g.translate(150, 110); g.scale(k, k); g.rotate(-0.08); glowText(g, s.plan.reach === 2 ? storyLine(this.model, 'superReach', 0, 'SUPER REACH!!') : storyLine(this.model, 'reach', 0, 'REACH!'), 0, 0, 34, '#ffe34a', '#f00'); g.restore(); }
    if (this.cut) this.drawCut(g, W, H, p);
    if (s.phase === 'win') { const k = 1 + Math.sin(t * 10) * 0.07; g.save(); g.translate(W / 2, 440); g.scale(k, k); glowText(g, s.kind === 'kakuhen' ? 'FEVER!!  大当り' : 'BONUS  大当り', 0, 0, 42, '#fff', '#e0245e'); g.restore(); }
    if (s.phase === 'round') {
      glowText(g, `ROUND ${s.n} / ${s.total}`, 140, 96, 34, '#fff', '#e0245e');
      const pct = Math.min(1, s.count / s.max); g.fillStyle = 'rgba(20,6,30,.6)'; g.fillRect(W - 250, 80, 226, 30); g.fillStyle = '#35ff8a'; g.fillRect(W - 247, 83, 220 * pct, 24);
      glowText(g, `${s.count} / ${s.max}`, W - 137, 96, 22, '#fff', '#000'); glowText(g, `${s.pay} BALLS`, W - 137, 146, 36, '#fff', '#f70');
    }
    // footer
    g.fillStyle = 'rgba(20,6,30,.6)'; g.fillRect(0, H - 44, W, 44);
    for (let i = 0; i < 4; i++) { g.fillStyle = i < this.holds ? p.c : '#3a2440'; g.beginPath(); g.arc(32 + i * 38, H - 22, 11, 0, 7); g.fill(); }
    g.font = `700 21px ${FONT}`; g.fillStyle = '#ffe6f2'; g.textAlign = 'right'; g.fillText(this.info.text || '', W - 16, H - 21);
    if (this.msgT > 0) glowText(g, this.msg, W / 2, H - 72, 30, '#fff', p.a);
    if (s.phase === 'idle' && !pl) glowText(g, storyLine(this.model, 'idle', 0, 'Land a ball in the roof cup or the WARP — Hana plays it!'), W / 2, H - 70, 22, '#fff', '#5a2346');
    this.texture.needsUpdate = true;
  }
}
