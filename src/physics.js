// 2D pachinko physics in board space (cm). Pure JS, no deps: runs in Node and the browser.
export const BALL_R = 0.55;
const CELL = 3, GX0 = -30, GY0 = -34, GW = 20, GH = 24; // static-collider grid
const BC = 1.2, BX0 = -30, BY0 = -34, BW = 50, BH = 58; // ball-ball grid
const MAXV = 720;
const KI = 0.4, SLIP = 1 / (1 + 1 / KI); // solid sphere: I = 2/5 m R^2; fraction of contact slip one impulse can cancel
const E_REST = 14; // below this normal speed (cm/s) a contact is treated as resting: no bounce

export class Sim {
  // opts: cap = most balls at once; noBB = balls pass through each other (path studies)
  constructor(layout, opts = {}) {
    this.L = layout; this.noBB = !!opts.noBB; this.clamps = 0; this.nudge = opts.nudge !== false; // nudge: false leaves resting balls where they are (tools/nudges.mjs)
    this.g = layout.gravity ?? 900;
    this.cap = opts.cap ?? 600;
    const c = this.cap;
    this.x = new Float64Array(c); this.y = new Float64Array(c);
    this.vx = new Float64Array(c); this.vy = new Float64Array(c);
    this.age = new Float64Array(c); this.flags = new Int32Array(c);
    // play-test tracking: a stable id per ball plus running stats (see track.js)
    this.bid = new Int32Array(c); this.nPin = new Int32Array(c); this.peak = new Float32Array(c); this.slow = new Float32Array(c); this.slowMax = new Float32Array(c); this.life = new Float32Array(c); this.nextId = 1;
    this.rot = new Float64Array(c); this.rx = new Float64Array(c); // spin angle & axis tilt for visuals
    this.w = new Float64Array(c); // spin about the board normal (rad/s), coupled to contacts by friction
    this.n = 0;
    this.events = []; this.hits = [];
    this.pending = [];
    this.time = 0;
    this.segs = layout.segs.map(s => ({ mu: 0.28, e: 0.3, r: 0.1, enabled: true, ...s }));
    this.circs = layout.circs.map(s => ({ e: 0.45, mu: 0.22, enabled: true, w: 0, a: 0, ...s }));
    this.spinners = this.circs.filter(c => c.spin); // bumpers whose printed face turns when struck (visual only)
    this.wm = layout.windmills.map(w => ({ w: 0, a: Math.random() * 6, I: 6, blades: 3, len: 2.2, ...w }));
    this.sensors = layout.sensors.map((s, i) => ({ active: true, bit: 1 << (i % 30), ...s }));
    for (const s of this.segs) if (s.need) s.needBit = this.sensors.find(q => q.id === s.need).bit; // one-way walls
    this.grid = Array.from({ length: GW * GH }, () => []);
    for (const s of this.segs) this._insert(s, Math.min(s.ax, s.bx), Math.min(s.ay, s.by), Math.max(s.ax, s.bx), Math.max(s.ay, s.by), s.r);
    for (const c of this.circs) this._insert(c, c.x, c.y, c.x, c.y, c.r);
    this.head = new Int32Array(BW * BH); this.next = new Int32Array(c);
  }
  _insert(o, x0, y0, x1, y1, r) {
    const m = r + 0.7;
    const i0 = Math.max(0, Math.floor((x0 - m - GX0) / CELL)), i1 = Math.min(GW - 1, Math.floor((x1 + m - GX0) / CELL));
    const j0 = Math.max(0, Math.floor((y0 - m - GY0) / CELL)), j1 = Math.min(GH - 1, Math.floor((y1 + m - GY0) / CELL));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) this.grid[i * GH + j].push(o);
  }
  setGroup(name, on) {
    for (const s of this.segs) if (s.group === name) s.enabled = on;
    for (const s of this.circs) if (s.group === name) s.enabled = on;
  }
  sensor(id) { return this.sensors.find(s => s.id === id); }
  spawn(x, y, vx, vy, w = 0, carry = null) {
    if (this.n >= this.cap) return -1;
    const i = this.n++; this.w[i] = w;
    this.bid[i] = carry ? carry.ball : this.nextId++; this.nPin[i] = carry ? carry.pins : 0; this.peak[i] = carry ? carry.peak : y; this.slow[i] = 0; this.slowMax[i] = carry ? carry.slowMax : 0; this.life[i] = carry ? carry.life : 0;
    this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.age[i] = 0; this.flags[i] = 0;
    this.rot[i] = Math.random() * 6.28; this.rx[i] = Math.random() * 6.28;
    return i;
  }
  _remove(i) {
    const l = --this.n;
    if (i !== l) {
      this.x[i] = this.x[l]; this.y[i] = this.y[l]; this.vx[i] = this.vx[l]; this.vy[i] = this.vy[l];
      this.age[i] = this.age[l]; this.flags[i] = this.flags[l]; this.rot[i] = this.rot[l]; this.rx[i] = this.rx[l]; this.w[i] = this.w[l];
      this.bid[i] = this.bid[l]; this.nPin[i] = this.nPin[l]; this.peak[i] = this.peak[l]; this.slow[i] = this.slow[l]; this.slowMax[i] = this.slowMax[l]; this.life[i] = this.life[l];
    }
  }
  stats(i) { return { ball: this.bid[i], pins: this.nPin[i], peak: +this.peak[i].toFixed(1), slowMax: +this.slowMax[i].toFixed(2), life: +this.life[i].toFixed(2) }; }
  clear() { this.n = 0; this.pending.length = 0; }

  step(dt) {
    this.time += dt;
    const { x, y, vx, vy } = this;
    // pending warps
    for (let k = this.pending.length - 1; k >= 0; k--) {
      const p = this.pending[k];
      if ((p.t -= dt) > 0) continue;
      this.pending.splice(k, 1);
      // a ball leaving a bowl: hole 0 keeps it (the V hole), any other drops it back into play below
      if (p.bowl && p.hole === 0) { this.events.push({ t: 'sensor', id: p.bowl.id + 'V', x: p.bowl.x, y: p.bowl.y, end: true, ...p.carry }); continue; }
      const i = this.spawn(p.x, p.y, p.vx, p.vy, 0, p.carry); if (i >= 0) this.flags[i] |= p.flags || 0;
      if (p.bowl) this.events.push({ t: 'sensor', id: p.bowl.id + 'Miss', x: p.x, y: p.y, ball: p.carry.ball, life: p.carry.life });
    }
    // windmills
    for (const m of this.wm) { m.w -= m.w * 0.5 * dt; if (Math.abs(m.w) < 1e-4) m.w = 0; if (m.w > 18) m.w = 18; if (m.w < -18) m.w = -18; m.a += m.w * dt; }
    for (const c of this.spinners) { c.w -= c.w * 1.1 * dt; c.a += c.w * dt; }
    const g = this.g; this._gdt = g * dt;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt; this.life[i] += dt; if (y[i] > this.peak[i]) this.peak[i] = y[i];
      // a ball that barely moves for a second is reported once as stuck, with where it sat
      if (vx[i] * vx[i] + vy[i] * vy[i] < 16) { const was = this.slow[i]; this.slow[i] += dt; if (this.slow[i] > this.slowMax[i]) this.slowMax[i] = this.slow[i]; if (was < 1 && this.slow[i] >= 1) this.events.push({ t: 'stuck', ball: this.bid[i], x: x[i], y: y[i], life: this.life[i] }); } else this.slow[i] = 0;
      vy[i] -= g * dt; vx[i] -= vx[i] * 0.03 * dt; vy[i] -= vy[i] * 0.03 * dt;
      const sp = Math.hypot(vx[i], vy[i]);
      if (sp > MAXV) { this.clamps++; vx[i] *= MAXV / sp; vy[i] *= MAXV / sp; }
      x[i] += vx[i] * dt; y[i] += vy[i] * dt;
      this.w[i] -= this.w[i] * 0.05 * dt; this.rot[i] += this.w[i] * dt;
    }
    // static colliders
    for (let i = 0; i < this.n; i++) {
      const ci = Math.floor((x[i] - GX0) / CELL), cj = Math.floor((y[i] - GY0) / CELL);
      if (ci < 0 || cj < 0 || ci >= GW || cj >= GH) continue;
      const list = this.grid[ci * GH + cj];
      for (let k = 0; k < list.length; k++) {
        const o = list[k]; if (!o.enabled || (o.needBit && !(this.flags[i] & o.needBit))) continue;
        if (o.ax !== undefined) this._seg(i, o); else this._circ(i, o);
      }
      for (const m of this.wm) this._wind(i, m);
    }
    // ball-ball
    if (!this.noBB) {
    this.head.fill(-1);
    for (let i = 0; i < this.n; i++) {
      const bx = Math.floor((x[i] - BX0) / BC), by = Math.floor((y[i] - BY0) / BC);
      if (bx < 0 || by < 0 || bx >= BW || by >= BH) { this.next[i] = -1; continue; }
      const h = bx * BH + by; this.next[i] = this.head[h]; this.head[h] = i;
    }
    const D = BALL_R * 2;
    for (let i = 0; i < this.n; i++) {
      const bx = Math.floor((x[i] - BX0) / BC), by = Math.floor((y[i] - BY0) / BC);
      if (bx < 1 || by < 1 || bx >= BW - 1 || by >= BH - 1) continue;
      for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) {
        for (let j = this.head[(bx + ax) * BH + by + ay]; j >= 0; j = this.next[j]) {
          if (j <= i) continue;
          const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
          if (d2 >= D * D || d2 < 1e-9) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = (D - d) * 0.5;
          x[i] -= nx * ov; y[i] -= ny * ov; x[j] += nx * ov; y[j] += ny * ov;
          const rv = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
          if (rv < 0) {
            const jj = -(1 + (rv > -E_REST ? 0 : 0.7)) * rv * 0.5; vx[i] -= jj * nx; vy[i] -= jj * ny; vx[j] += jj * nx; vy[j] += jj * ny;
            // steel on steel: light friction couples the two spins
            const tx = -ny, ty = nx, w = this.w, sl = (vx[j] - vx[i]) * tx + (vy[j] - vy[i]) * ty + (w[i] + w[j]) * BALL_R; let jt = -sl * SLIP * 0.5; const lim = 0.12 * jj; if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
            vx[i] -= jt * tx; vy[i] -= jt * ty; vx[j] += jt * tx; vy[j] += jt * ty; w[i] -= jt / (KI * BALL_R); w[j] -= jt / (KI * BALL_R);
            if (rv < -60) this.hit('ball', x[i], y[i], -rv);
          }
        }
      }
    }
    }
    // anti-stall: a ball resting on a pin for a while gets a tiny shake (logged as a 'bump' with where it sat)
    for (let i = 0; i < this.n; i++) {
      // only a ball that has sat almost still for 0.35 s is shaken, so balls merely rolling slowly are left alone
      if (this.nudge && this.slow[i] > 0.35) { if (Math.random() < 0.02) { this.slow[i] = 0; this.events.push({ t: 'bump', ball: this.bid[i], x: x[i], y: y[i], life: this.life[i] }); vx[i] += (Math.random() - 0.5) * 60; vy[i] += 20; } }
    }
    // sensors / out
    const outY = this.L.outY;
    for (let i = this.n - 1; i >= 0; i--) {
      if (y[i] < outY || y[i] > 40 || Math.abs(x[i]) > 30) { this.events.push({ t: 'out', x: x[i], y: y[i], ...this.stats(i) }); this._remove(i); continue; }
      for (const s of this.sensors) {
        if (!s.active) continue;
        const inside = s.r !== undefined ? Math.hypot(x[i] - s.x, y[i] - s.y) < s.r : (Math.abs(x[i] - s.x) < s.hw && Math.abs(y[i] - s.y) < s.hh);
        if (!inside) continue;
        if (s.kind === 'gate') { if (this.flags[i] & s.bit) continue; this.flags[i] |= s.bit; this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], ball: this.bid[i], life: this.life[i] }); }
        else if (s.kind === 'return') { if (this.age[i] < 0.6) continue; this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], end: true, ...this.stats(i) }); this._remove(i); break; }
        else if (s.kind === 'warp') {
          const T = (s.pAccept !== undefined && Math.random() > s.pAccept) ? { tx: s.alt.x, ty: s.alt.y, spread: s.alt.spread, side: s.alt.side } : s;
          this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], accept: T === s, delay: s.delay ?? 0.5, ball: this.bid[i], life: this.life[i] });
          this.pending.push({ t: s.delay ?? 0.5, x: T.tx + (T.spread ? (Math.random() - 0.5) * T.spread : 0) + (T.side ? (Math.random() < 0.5 ? -1 : 1) * (T.side[0] + Math.random() * (T.side[1] - T.side[0])) : 0), y: T.ty, vx: s.tvx ?? 0, vy: s.tvy ?? 0, flags: this.flags[i], carry: this.stats(i) }); this._remove(i); break;
        } else if (s.kind === 'bowl') {
          // the ball circles the bowl for `delay` seconds, then drops through one of the holes (picked now, so the renderer can aim the orbit)
          const hole = s.pV !== undefined ? (Math.random() < s.pV ? 0 : 1 + ((Math.random() * (s.holes - 1)) | 0)) : (Math.random() * s.holes) | 0;
          this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], delay: s.delay, hole, ball: this.bid[i], life: this.life[i] });
          this.pending.push({ t: s.delay, bowl: s, hole, x: s.tx + (Math.random() - 0.5) * 1.2, y: s.ty, vx: (Math.random() - 0.5) * 40, vy: -15, flags: this.flags[i], carry: this.stats(i) }); this._remove(i); break;
        } else { this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], end: true, ...this.stats(i) }); this._remove(i); break; }
      }
    }
  }
  // Coulomb friction at a contact with normal (nx,ny): trades sliding for spin (and back), so balls roll
  // along rails at 5/7 g, pick up spin off nails and kick sideways when a spinning ball lands.
  _friction(i, nx, ny, jn, mu, svx = 0, svy = 0) {
    const { vx, vy, w } = this, tx = -ny, ty = nx;
    const slip = (vx[i] - svx) * tx + (vy[i] - svy) * ty - w[i] * BALL_R;
    const lim = mu * (jn + this._gdt * Math.max(0, ny)); let jt = -slip * SLIP; if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
    vx[i] += jt * tx; vy[i] += jt * ty; w[i] -= jt / (KI * BALL_R);
  }
  hit(kind, x, y, speed) { if (this.hits.length < 80) this.hits.push({ kind, x, y, speed }); }

  // Fire the shooter. If a ball that fell back is sitting on the striker, the striker hits that ball instead of
  // feeding a new one (returns { i, fresh: false }); otherwise a new ball is fed (fresh: true). i < 0: board full.
  launch(l, v, w = 0) {
    const D = BALL_R * 1.9; let hit = -1, low = 1e9;
    for (let i = 0; i < this.n; i++) { const dx = this.x[i] - l.x, dy = this.y[i] - l.y; if (dx * dx + dy * dy < D * D) { const h = dx * l.dirx + dy * l.diry; if (h < low) { low = h; hit = i; } } }
    if (hit >= 0) { this.events.push({ t: 'rehit', ball: this.bid[hit], life: this.life[hit] }); this.vx[hit] = l.dirx * v; this.vy[hit] = l.diry * v; this.w[hit] = w; this.age[hit] = 0; return { i: hit, fresh: false }; }
    return { i: this.spawn(l.x, l.y, l.dirx * v, l.diry * v, w), fresh: true };
  }

  _circ(i, c) {
    const { x, y, vx, vy } = this;
    const dx = x[i] - c.x, dy = y[i] - c.y, R = BALL_R + c.r, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
    x[i] = c.x + nx * R; y[i] = c.y + ny * R;
    const vn = vx[i] * nx + vy[i] * ny;
    if (vn < 0) {
      const e = vn > -E_REST ? 0 : c.e * (0.93 + Math.random() * 0.14), jn = -(1 + e) * vn;
      vx[i] += jn * nx; vy[i] += jn * ny;
      this._friction(i, nx, ny, jn, c.mu);
      // nails flex and are never perfectly round: a small scatter keeps trajectories chaotic
      if (vn < -E_REST) { const j = (Math.random() - 0.5) * 5; vx[i] += -ny * j; vy[i] += nx * j; }
      if (vn < -E_REST) this.nPin[i]++;
      if (c.spin) { c.w += (vx[i] * -ny + vy[i] * nx) * 0.05; if (c.w > 26) c.w = 26; else if (c.w < -26) c.w = -26; }
      if (vn < -35) this.hit(c.deco ? 'bumper' : 'pin', x[i], y[i], -vn);
    }
  }
  _seg(i, s) {
    const { x, y, vx, vy } = this;
    const ex = s.bx - s.ax, ey = s.by - s.ay, l2 = ex * ex + ey * ey;
    let t = ((x[i] - s.ax) * ex + (y[i] - s.ay) * ey) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s.ax + ex * t, py = s.ay + ey * t;
    const dx = x[i] - px, dy = y[i] - py, R = BALL_R + s.r, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 1e-6; let nx = dx / d, ny = dy / d;
    if (d < 1e-5) { nx = -ey; ny = ex; const l = Math.hypot(nx, ny); nx /= l; ny /= l; }
    x[i] = px + nx * R; y[i] = py + ny * R;
    const vn = vx[i] * nx + vy[i] * ny;
    if (vn < 0) {
      const jn = -(1 + (vn > -E_REST ? 0 : s.e)) * vn;
      vx[i] += jn * nx; vy[i] += jn * ny;
      this._friction(i, nx, ny, jn, s.mu);
      if (vn < -50) this.hit('wall', x[i], y[i], -vn);
    } else if (vn < 30) this._friction(i, nx, ny, 0, s.mu); // resting / rolling contact
  }
  _wind(i, m) {
    const { x, y, vx, vy } = this;
    const dx = x[i] - m.x, dy = y[i] - m.y;
    if (dx * dx + dy * dy > (m.len + 1) * (m.len + 1)) return;
    for (let b = 0; b < m.blades; b++) {
      const a = m.a + b * 6.2831853 / m.blades, ex = Math.cos(a) * m.len, ey = Math.sin(a) * m.len;
      let t = (dx * ex + dy * ey) / (m.len * m.len); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ex * t, cy = ey * t, qx = dx - cx, qy = dy - cy, R = BALL_R + 0.22, d2 = qx * qx + qy * qy;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = qx / d, ny = qy / d;
      x[i] = m.x + cx + nx * R; y[i] = m.y + cy + ny * R;
      const svx = -m.w * cy, svy = m.w * cx;
      const vn = (vx[i] - svx) * nx + (vy[i] - svy) * ny;
      if (vn < 0) {
        const rn = cx * ny - cy * nx, inv = rn * rn / m.I;
        const j = -(1 + 0.5) * vn / (1 + inv);
        vx[i] += j * nx; vy[i] += j * ny; m.w -= j * rn / m.I;
        this._friction(i, nx, ny, j, 0.25, svx, svy);
        if (vn < -30) this.hit('wind', x[i], y[i], -vn);
      }
    }
  }
}
