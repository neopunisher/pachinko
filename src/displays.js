// Lottery displays other than the plain reel screen: physical drum reels, the clock roulette, and the pixel
// quest battle screen. All speak the interface the rules use: startSpin(plan), update(dt, ev), draw(), win(kind),
// round(...), end(), plus `state` (so the cabinet lights know when a reach is on).
import * as THREE from 'three';
import { LCD, mkCanvas, tex, storyLine, raster, packArt } from './art.js';
import { spun } from './relief.js';

const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Arial Black",Impact,sans-serif';
const TAU = Math.PI * 2;
function label(g, text, x, y, size, fill, glow, align = 'center', room = g.canvas.width - 40) { g.font = `900 ${size}px ${FONT}`; const wide = g.measureText(text).width; if (wide > room) g.font = `900 ${size *= room / wide}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.shadowColor = glow; g.shadowBlur = glow ? size * 0.14 : 0; g.fillStyle = fill; g.fillText(text, x, y); g.shadowBlur = 0; }

// ------------------------------------------------------------------ drum reels
// Three printed drums turning behind a window, with a slim dot-matrix strip under them for the count and messages.
function drumGeo(R, w, seg = 64) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let i = 0; i <= seg; i++) { const v = i / seg, th = v * TAU, y = R * Math.sin(th), z = R * Math.cos(th); for (const j of [0, 1]) { pos.push((j - 0.5) * w, y, z); nor.push(0, Math.sin(th), Math.cos(th)); uv.push(j, v); } }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
export class DrumDisplay extends LCD {
  constructor(model, d, trim) {
    super(model, 704, 108); this.ang = [0, 0, 0]; this.info = {};
    const p = model.pal, root = this.root = new THREE.Group(); root.position.set(d.x, d.y, 0);
    // printed strip: value s sits in slot 7 − s so a rising reel position rolls the drum downward
    const C = 256, sc = mkCanvas(C, C * 8), g = sc.getContext('2d'), sym = raster(packArt(model, 'symbols'), C * 8, C);
    for (let s = 0; s < 8; s++) {
      const y = (7 - s) * C, hot = s % 2 === 0; const gr = g.createLinearGradient(0, y, 0, y + C); gr.addColorStop(0, hot ? '#fff4f8' : '#f2f6ff'); gr.addColorStop(1, hot ? '#ffd9e6' : '#d6e2ff'); g.fillStyle = gr; g.fillRect(0, y, C, C);
      g.fillStyle = hot ? p.a : p.b; g.fillRect(0, y, C, 10); g.fillRect(0, y + C - 10, C, 10);
      if (sym) g.drawImage(sym, s * C, 0, C, C, 14, y + 14, C - 28, C - 28); else { g.font = `900 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = hot ? '#c8103c' : '#1b3fa8'; g.fillText(String(s + 1), C / 2, y + C / 2 + 8); }
    }
    const st = tex(sc, true, 16), mat = new THREE.MeshStandardMaterial({ map: st, emissiveMap: st, emissive: 0xffffff, emissiveIntensity: 0.34, roughness: 0.42, metalness: 0 });
    const R = 3.9, W = 4.8, geo = drumGeo(R, W), top = d.h / 2, cy = 1.25, half = 2.6;
    this.drums = [0, 1, 2].map(i => { const m = new THREE.Mesh(geo, mat); m.position.set((i - 1) * 5.2, cy, 1.0 - R); m.castShadow = false; m.receiveShadow = true; root.add(m); return m; });
    const dark = new THREE.MeshStandardMaterial({ color: 0x07070b, roughness: 0.6, metalness: 0.3 });
    const box = (w, h, dpt, x, y, z, m = dark) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, dpt), m); q.position.set(x, y, z); q.castShadow = true; q.receiveShadow = true; root.add(q); return q; };
    box(d.w, d.h, 0.05, 0, 0, 0.08);                                             // well
    box(d.w, top - (cy + half), 1.1, 0, (top + cy + half) / 2, 0.6);             // cowl above the drums
    box(d.w, cy - half + top - 2.45, 1.1, 0, (cy - half - top + 2.45) / 2, 0.6); // sill between drums and strip
    for (const x of [-2.6, 2.6, -7.85, 7.85]) box(0.42, half * 2 + 0.1, 1.25, x, cy, 0.62, trim);
    // win-line pointers
    this.lamp = new THREE.MeshBasicMaterial({ color: p.c });
    for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.7, 3).rotateZ(sx * Math.PI / 2), this.lamp); t.position.set(sx * 7.55, cy, 1.3); root.add(t); }
    // header plate
    const hc = mkCanvas(704, 78), hg = hc.getContext('2d'); hg.fillStyle = '#05050a'; hg.fillRect(0, 0, 704, 78); label(hg, model.name, 352, 41, 40, '#fff', p.a); const ht = tex(hc, true, 8);
    const head = new THREE.Mesh(new THREE.PlaneGeometry(d.w - 0.6, 1.5), new THREE.MeshBasicMaterial({ map: ht, color: 0xcfcfcf })); head.position.set(0, top - 0.95, 1.16); root.add(head);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(d.w - 0.3, 2.3), new THREE.MeshBasicMaterial({ map: this.texture, color: 0xdcdcdc })); strip.position.set(0, -top + 1.25, 0.3); root.add(strip);
  }
  update(dt, ev) {
    const idle = this.state.phase === 'idle', keep = idle ? this.reel.slice() : null;
    super.update(dt, ev); if (idle && this.state.phase === 'idle') this.reel = keep; // resting drums stand still
    const s = this.state;
    for (let i = 0; i < 3; i++) {
      const stopped = s.phase === 'spin' ? s.stopped[i] : true, pos = stopped ? Math.round(this.reel[i]) % 8 : this.reel[i];
      let target = TAU * (pos + 0.5) / 8, a = this.ang[i];
      if (stopped) { target += Math.round((a - target) / TAU) * TAU; if (target < a - 0.05) target += TAU; a += (target - a) * Math.min(1, dt * 16); } else { target += Math.round((a - target) / TAU) * TAU; a = target; }
      this.ang[i] = a; this.drums[i].rotation.x = a;
    }
  }
  draw() {
    if (this.acc < 1 / 20) return; this.acc = 0;
    const g = this.g, W = this.W, H = this.H, p = this.model.pal, s = this.state, t = this.t, reach = s.phase === 'spin' && s.plan.reach && s.t > s.plan.stopT[1];
    g.fillStyle = '#04040a'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.03)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2);
    for (let i = 0; i < 4; i++) { g.fillStyle = i < this.holds ? p.c : '#23232e'; g.beginPath(); g.arc(30 + i * 34, 34, 11, 0, 7); g.fill(); }
    label(g, this.mode === 'kakuhen' ? 'FEVER MODE' : this.mode === 'support' ? 'TIME SAVING' : 'NORMAL', 16, 80, 21, this.mode === 'normal' ? '#8f9bb8' : p.c, p.c, 'left');
    let mid = '', col = '#fff', glow = p.a;
    if (s.phase === 'round' && s.open && !s.count && this.toRight) { mid = `SHOOT RIGHT  ${'▸'.repeat(1 + Math.floor(t * 5) % 3)}`; glow = '#f50'; }
    else if (s.phase === 'round') { mid = `ROUND ${s.n}/${s.total}   ${s.open ? `${s.count}/${s.max}` : s.n < s.total ? 'NEXT…' : 'DONE'}   ${s.pay} BALLS`; glow = '#f70'; }
    else if (s.phase === 'win') { mid = Math.floor(t * 4) % 2 ? storyLine(this.model, s.kind === 'kakuhen' ? 'fever' : 'win', 0, 'BONUS  大当り') : ''; col = '#ffe34a'; glow = '#f00'; }
    else if (this.cut) { mid = storyLine(this.model, 'cut', this.cut.kind, 'GET READY!!'); col = '#ffe34a'; glow = '#f00'; if (this.cut.t > 2.2) this.cut = null; }
    else if (reach) { mid = Math.floor(t * 5) % 2 ? storyLine(this.model, s.plan.reach === 2 ? 'superReach' : 'reach', 0, 'REACH') : ''; col = '#ffe34a'; glow = '#f00'; }
    else if (this.msgT > 0) mid = this.msg; else if (this.mode !== 'normal' && this.toRight) { mid = `SHOOT RIGHT  ${'▸'.repeat(1 + Math.floor(t * 5) % 3)}`; glow = '#f50'; } else if (s.phase === 'idle') mid = storyLine(this.model, 'idle', Math.floor(t / 6), '');
    let size = 34; g.font = `900 ${size}px ${FONT}`; while (size > 16 && g.measureText(mid).width > 400) { size -= 2; g.font = `900 ${size}px ${FONT}`; }
    label(g, mid, W / 2 + 30, 40, size, col, glow);
    g.font = `700 19px ${FONT}`; g.fillStyle = '#9fb0d0'; g.textAlign = 'right'; g.fillText(this.info.text || '', W - 14, 84);
    this.lamp.color.set(reach || s.phase === 'win' ? (Math.floor(t * 8) % 2 ? '#ffffff' : '#ff3030') : p.c);
    this.texture.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ clock roulette
// The hand is the lottery: it spins, slows and stops on an hour. 12 is the jackpot.
export class ClockDisplay {
  constructor(model, d, face, mats) { // face: the moulded dial, or nothing
    this.model = model; this.a = 0; this.state = { phase: 'idle' }; this.info = {}; this.mode = 'normal'; this.holds = 0; this.hour = -1;
    const root = this.root = new THREE.Group(); root.position.set(d.x, d.y, 0); const r = d.r;
    const oct = new THREE.Shape(Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * TAU, k = r * 0.96 / Math.cos(Math.PI / 8) * 0.96; return new THREE.Vector2(Math.cos(a) * k, Math.sin(a) * k); }));
    const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(oct, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.16, bevelSize: r * 0.045, bevelSegments: 4 }), mats.rim); rim.position.z = 0.16; rim.castShadow = true; root.add(rim);
    const seat = new THREE.Mesh(spun([[r * 0.85, 0.98], [r * 0.86, 1.16], [r * 0.885, 1.25], [r * 0.92, 1.24], [r * 0.945, 1.12], [r * 0.95, 1.0]], 72), mats.bezel); seat.castShadow = true; root.add(seat);
    if (face) { face.position.z = 1.0; root.add(face); }
    const hand = this.hand = new THREE.Group(); hand.position.z = 1.14;
    const sh = new THREE.Shape(); sh.moveTo(-0.16, -0.35); sh.lineTo(0.16, -0.35); sh.lineTo(0.09, r * 0.62); sh.lineTo(0, r * 0.74); sh.lineTo(-0.09, r * 0.62); sh.closePath();
    const ptr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 2 }), mats.hand); ptr.castShadow = true; hand.add(ptr);
    const hub = new THREE.Mesh(spun([[0, 0.2], [0.12, 0.18], [0.2, 0.12], [0.24, 0.02], [0.3, 0], [0.3, -0.1]], 24), mats.hub); hub.position.z = 0.1; hand.add(hub); root.add(hand);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(r * 0.88, 28, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.22), mats.glass); glass.position.z = 1.05; root.add(glass);
  }
  startSpin(plan) {
    const H = plan.hours, target = plan.hour / H * TAU, a0 = ((this.a % TAU) + TAU) % TAU, turns = plan.reach ? 4 : 3;
    this.state = { phase: 'spin', plan, t: 0, a0, total: turns * TAU + ((target - a0) % TAU + TAU) % TAU };
  }
  update(dt, ev) {
    const s = this.state;
    if (s.phase === 'spin') {
      s.t += dt; const pl = s.plan, u = Math.min(1, s.t / pl.dur), k = 1 - Math.pow(1 - u, pl.reach ? 5 : 3); this.a = s.a0 + s.total * k;
      const h = Math.floor(this.a / (TAU / pl.hours) + 0.5); if (h !== this.hour) { this.hour = h; ev?.tick?.(); }
      if (u >= 1) { this.a = pl.hour / pl.hours * TAU; this.state = { phase: 'idle' }; ev?.done?.(pl); }
    } else if (s.phase === 'win') { s.t += dt; this.a += dt * 7; }
  }
  win() { this.state = { phase: 'win', t: 0 }; } // no say(): a clock has no screen, so its lines go to the caption under the machine
  end() { if (this.state.phase === 'win') { this.state = { phase: 'idle' }; this.a = 0; } }
  fresh() { this.state = { phase: 'idle' }; }
  draw() { this.hand.rotation.z = -this.a; }
}

// ------------------------------------------------------------------ pixel quest (battle) screen
// The spin is a walk down a dungeon corridor. A reach is a monster in the way: the hero fights it while the
// last reel turns. Win and the chest opens. Sprites and reel symbols are the pack's own pixel art.
export class BattleLCD extends LCD {
  constructor(model) {
    super(model); this.g.imageSmoothingEnabled = false; this.scroll = 0; this.coins = Array.from({ length: 40 }, (_, i) => ({ p: i * 0.37 % 1, x: (i * 97) % 704, s: 0.6 + (i * 13 % 10) / 14 }));
    const spr = k => raster(packArt(model, k), 256, 256); this.spr = { hero: spr('hero'), foe1: spr('foe1'), foe2: spr('foe2'), chest: spr('chest'), coin: spr('coin') };
  }
  sprite(k, x, y, size, flip = false, alpha = 1) { const im = this.spr[k], g = this.g; if (!im) return; g.save(); g.globalAlpha = alpha; g.translate(x, y); if (flip) g.scale(-1, 1); g.drawImage(im, -size / 2, -size, size, size); g.restore(); }
  draw() {
    if (this.acc < 1 / 30) return; const dtA = this.acc; this.acc = 0;
    const g = this.g, W = this.W, H = this.H, p = this.model.pal, s = this.state, t = this.t, spin = s.phase === 'spin', reach = spin && s.plan.reach && s.t > s.plan.stopT[1], win = s.phase === 'win' || s.phase === 'round';
    const prog = reach ? Math.min(1, (s.t - s.plan.stopT[1]) / Math.max(0.1, s.plan.dur - s.plan.stopT[1])) : 0;
    if (spin && !reach) this.scroll += dtA * 240;
    // corridor: brick wall, torches, flagstones
    g.fillStyle = win ? '#3a2408' : reach ? '#2a0812' : '#14102a'; g.fillRect(0, 0, W, H);
    const bw = 64, bh = 32, off = this.scroll % bw;
    for (let row = 0; row < 11; row++) for (let i = -1; i < 13; i++) { const x = i * bw - off + (row % 2 ? bw / 2 : 0), y = 56 + row * bh; g.fillStyle = (i * 7 + row * 3 + Math.floor(this.scroll / bw)) % 5 === 0 ? (win ? '#6a4a14' : reach ? '#4a1020' : '#27204a') : (win ? '#553a10' : reach ? '#3a0c1a' : '#1e183c'); g.fillRect(Math.round(x) + 2, y + 2, bw - 4, bh - 4); }
    for (let k = 0; k < 3; k++) { const x = ((k * 300 - this.scroll * 1) % 900 + 900) % 900 - 60, fl = Math.sin(t * 14 + k) * 4; g.fillStyle = '#5a4a3a'; g.fillRect(x - 5, 150, 10, 34); g.fillStyle = '#ffb020'; g.fillRect(x - 10, 126 + fl, 20, 24 - fl); g.fillStyle = '#fff2a0'; g.fillRect(x - 5, 136 + fl, 10, 14 - fl); const gl = g.createRadialGradient(x, 140, 4, x, 140, 110); gl.addColorStop(0, 'rgba(255,170,40,.28)'); gl.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = gl; g.fillRect(x - 110, 30, 220, 220); }
    g.fillStyle = '#0c0a18'; g.fillRect(0, 408, W, H - 408); for (let i = -1; i < 9; i++) { const x = i * 96 - (this.scroll * 1.2) % 96; g.fillStyle = i % 2 ? '#2a2644' : '#221e3a'; g.fillRect(Math.round(x), 408, 92, 20); g.fillRect(Math.round(x) + 48, 432, 92, 22); }
    this.modeSky(g, W, H);
    // item slots (the reels)
    if (s.phase !== 'round') {
      const rw = 104, gap = 14, x0 = (W - rw * 3 - gap * 2) / 2, y0 = 66;
      for (let i = 0; i < 3; i++) {
        const x = x0 + i * (rw + gap); g.fillStyle = '#05040c'; g.fillRect(x - 6, y0 - 6, rw + 12, rw + 12); g.fillStyle = p.c; g.fillRect(x - 6, y0 - 6, rw + 12, 4); g.fillRect(x - 6, y0 + rw + 2, rw + 12, 4); g.fillRect(x - 6, y0 - 6, 4, rw + 12); g.fillRect(x + rw + 2, y0 - 6, 4, rw + 12);
        g.save(); g.beginPath(); g.rect(x, y0, rw, rw); g.clip();
        const stopped = this.still(i), pos = stopped ? Math.round(this.reel[i]) % 8 : this.reel[i], base = Math.floor(pos), fr = stopped ? 0 : pos - base;
        for (let k = -1; k <= 1; k++) { const sym = ((base - k) % 8 + 8) % 8; this.symbol(g, sym, x + rw / 2, y0 + rw / 2 + (k + fr) * rw, 66, p.a); }
        g.restore();
        if (s.phase === 'win' && Math.floor(t * 8) % 2) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y0, rw, rw); }
      }
    }
    // hero
    const walk = spin && !reach, lunge = reach && prog < 0.92 ? Math.max(0, Math.sin(t * 5.2)) : 0, lost = reach && !s.plan.hit && prog > 0.92;
    const hx = 170 + lunge * 150 - (lost ? (prog - 0.92) * 900 : 0), hy = 408 - Math.abs(Math.sin(t * (walk ? 11 : 3))) * (walk ? 12 : 4) - (win ? Math.abs(Math.sin(t * 8)) * 40 : 0);
    this.sprite('hero', hx, hy, 150, false);
    // the monster in the way
    if (reach) {
      const k = s.plan.reach === 2 ? 'foe2' : 'foe1', size = s.plan.reach === 2 ? 230 : 150, enter = Math.min(1, (s.t - s.plan.stopT[1]) / 0.6), dead = s.plan.hit && prog > 0.92;
      const hitNow = lunge > 0.92, mx = 520 + (1 - enter) * 300 + (hitNow ? 10 : 0), my = 408 - Math.abs(Math.sin(t * 4)) * 6;
      if (!dead || Math.floor(t * 16) % 2) this.sprite(k, mx, my, size, false, dead ? 0.6 : 1);
      const hp = Math.max(s.plan.hit ? 0 : 0.14, 1 - prog * (s.plan.hit ? 1.09 : 0.86)); g.fillStyle = '#000'; g.fillRect(548, 104, 144, 22); g.fillStyle = hp > 0.3 ? '#35ff8a' : '#ff4a4a'; g.fillRect(552, 108, 136 * hp, 14);
      label(g, s.plan.reach === 2 ? storyLine(this.model, 'foe2', 0, 'DRAGON') : storyLine(this.model, 'foe1', 0, 'SLIME'), 620, 84, 20, '#fff', '#000', 'center', 150);
      if (hitNow) { label(g, String(10 + Math.floor(t * 7) % 80), mx - 40, my - size - 6 + Math.sin(t * 30) * 4, 30, '#fff', '#f00'); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, H); }
      if (lost) label(g, storyLine(this.model, 'lose', 0, 'IT GOT AWAY…'), W / 2, 300, 34, '#fff', '#000');
      else if (!this.cut) { const kk = 1 + Math.sin(t * 14) * 0.06; g.save(); g.translate(170, 216); g.scale(kk, kk); label(g, s.plan.reach === 2 ? storyLine(this.model, 'superReach', 0, 'BOSS BATTLE!!') : storyLine(this.model, 'reach', 0, 'ENCOUNTER!'), 0, 0, 30, '#ffe34a', '#f00'); g.restore(); }
    }
    if (win) { // treasure room
      this.sprite('chest', 500, 408, 190); for (const c of this.coins) { const u = (c.p + t * 0.5 * c.s) % 1, x = 500 + (c.x - 352) * u * 1.3, y = 300 - Math.sin(u * Math.PI) * 300 + u * 120; if (this.spr.coin) g.drawImage(this.spr.coin, x - 16, y - 16, 32, 32); else { g.fillStyle = '#ffd34a'; g.fillRect(x - 8, y - 8, 16, 16); } }
      if (s.phase === 'win') { const k = 1 + Math.sin(t * 10) * 0.07; g.save(); g.translate(W / 2, 250); g.scale(k, k); label(g, storyLine(this.model, s.kind === 'kakuhen' ? 'fever' : 'win', 0, 'TREASURE!!  大当り'), 0, 0, 42, '#fff', '#f70'); g.restore(); }
      else { label(g, `ROUND ${s.n} / ${s.total}`, 190, 96, 40, '#fff', '#f70'); const pct = Math.min(1, s.count / s.max); g.fillStyle = '#000'; g.fillRect(44, 130, 292, 30); g.fillStyle = '#35ff8a'; g.fillRect(48, 134, 284 * pct, 22); label(g, `${s.count} / ${s.max}`, 190, 146, 20, '#fff', '#000'); label(g, `${s.pay} BALLS`, 190, 200, 44, '#ffe34a', '#a40'); }
    }
    if (s.phase === 'round' ? s.open : this.mode !== 'normal' && !reach && s.phase !== 'win') this.aimRight(g, s.phase === 'round' ? 196 : W / 2, s.phase === 'round' ? 250 : 206, 24);
    if (this.cut) this.drawCut(g, W, H, p);
    // header / footer
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 0, W, 46); label(g, this.model.name, 14, 24, 22, '#fff', p.a, 'left');
    label(g, this.mode === 'kakuhen' ? 'FEVER MODE' : this.mode === 'support' ? 'TIME SAVING' : 'NORMAL', W - 14, 24, 21, this.mode === 'normal' ? '#9ab' : p.c, p.c, 'right');
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, H - 44, W, 44);
    for (let i = 0; i < 4; i++) { g.fillStyle = i < this.holds ? p.c : '#2a2440'; g.fillRect(20 + i * 36, H - 34, 24, 24); }
    g.font = `700 20px ${FONT}`; g.fillStyle = '#cfe'; g.textAlign = 'right'; g.fillText(this.info.text || '', W - 14, H - 21);
    if (this.msgT > 0) label(g, this.msg, W / 2, 470 - 30, 26, '#fff', p.b);
    else if (s.phase === 'idle') label(g, storyLine(this.model, 'idle', Math.floor(t / 6), 'PRESS START'), 470, 300, 30, Math.floor(t * 2) % 2 ? '#fff' : p.c, '#000', 'center', 430);
    this.drawMeter(g, W, H, p);
    this.texture.needsUpdate = true;
  }
}
