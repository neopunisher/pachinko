// 2D pachinko physics in board space (cm). Pure JS, no deps: runs in Node and the browser.
export const BALL_R = 0.55;
const CELL = 3, GX0 = -30, GY0 = -34, GW = 20, GH = 24; // static-collider grid
const BX0 = -30, BY0 = -34; // ball-ball grid: its cells are as wide as the biggest ball
const MAXV = 720;
const KI = 0.4, SLIP = 1 / (1 + 1 / KI); // solid sphere: I = 2/5 m R^2; fraction of contact slip one impulse can cancel
const E_REST = 14; // below this normal speed (cm/s) a contact is treated as resting: no bounce
// Every rail, nail and sensor gets the same fields in the same order, whatever the board gave it: the loops below then read them
// all through one fast path (this and the per-cell lists make the engine about three times as fast).
const even = keys => o => { const r = {}; for (const k of keys) r[k] = o[k]; for (const k in o) if (!(k in r)) r[k] = o[k]; return r; };
const SEG = even(['ax', 'ay', 'bx', 'by', 'ex', 'ey', 'l2', 'r', 'e', 'mu', 'enabled', 'needBit', 'need', 'group', 'fit']);
const CIRC = even(['x', 'y', 'r', 'e', 'mu', 'enabled', 'needBit', 'kick', 'bell', 'spin', 'deco', 'w', 'a', 'flash', 'id', 'group', 'lane', 'run', 'plain', 'tell', 'sticky', 'node']);
const SENSOR = even(['x', 'y', 'hw', 'hh', 'r', 'active', 'kind', 'mv', 'reach', 'bit', 'id', 'v', 'pull', 'drag', 'flip', 'share', 'm', 'tx', 'ty', 'tvx', 'tvy', 'delay', 'pAccept', 'alt', 'path', 'fire', 'holes', 'pV', 'to', 'ax', 'ay', 'ex', 'ey', 'l2', 'out', 'c', 's', 'by', 'from', 'split']);
// What a ball can be made of. A board lists its own under `matter`; the first one is what the striker is fed with.
//   r radius (cm) · mass (a steel ball is 1) · gravity (how strongly it falls: 0 floats, below 0 rises) · drag of the air · bounce (times that of what it hits) · pop (after so many seconds it is the first kind again)
export const STEEL = { id: 'steel', r: BALL_R, mass: 1, gravity: 1, drag: 0.03, bounce: 1 };
// Places where the laws of nature are others (layout.fields). Each pulls at one ball for one substep; e runs from 0 at the edge to 1 inside.
const FIELD = {
  // no weight: a stream carries the ball along (vx, vy) and keeps it in the middle
  lift(s, f, i, dt) {
    const dx = s.x[i] - f.x, dy = s.y[i] - f.y, ax = Math.abs(dx), ay = Math.abs(dy); if (ax > f.hw || ay > f.hh) return;
    const e = Math.min(1, (f.hh - ay) / 1.2, (f.hw - ax) / 0.4), k = f.grip * dt * e, last = dy * Math.sign(f.vy) > f.hh - f.spill; s.pull[i] *= 1 - e; f.n++; // last: at the end it spreads what it carries, so that nothing hovers there
    s.vx[i] += ((last ? (dx + (Math.random() - 0.5) * 0.6) * f.centre * 5 : -dx * f.centre) - s.vx[i]) * k; s.vy[i] += (f.vy - s.vy[i]) * k;
  },
  // a black hole: space turns round it, and bends the way of a ball into a circle that shrinks (drift cm/s) until the core has it
  well(s, f, i, dt) {
    const dx = s.x[i] - f.x, dy = s.y[i] - f.y, d2 = dx * dx + dy * dy; if (d2 > f.r * f.r) return;
    const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d, tx = -ny * f.spin, ty = nx * f.spin, { vx, vy } = s, vt = vx[i] * tx + vy[i] * ty, e = Math.min(1, (f.r - d) / 0.7), k = Math.min(1, f.grip * dt * e);
    f.n++; s.pull[i] *= 1 - e; const orbit = f.v * Math.sqrt(f.r / Math.max(d, 0.9)), v = orbit + (Math.hypot(vx[i], vy[i]) - orbit) * 0.8, c = vt * vt / Math.max(d, 0.5) * dt * e, // a fast ball keeps most of its speed for a while
      w = d < f.last ? 9 : f.drift * (1 + 3 / Math.max(d2, 1)) - c / 2; // (a step along the tangent leads c / 2 outward.) Inside the last orbit nothing holds it
    vx[i] += (tx * v - nx * w - vx[i]) * k - nx * c; vy[i] += (ty * v - ny * w - vy[i]) * k - ny * c;
  },
  // time runs slower
  slow(s, f, i) { const d = Math.hypot(s.x[i] - f.x, s.y[i] - f.y); if (d < f.r) { s.pace[i] *= 1 + (f.k - 1) * Math.min(1, (f.r - d) / 0.6); f.n++; } },
  heat(s, f, i, dt) { if (Math.abs(s.x[i] - f.x) < f.hw && Math.abs(s.y[i] - f.y) < f.hh) { s.heat[i] = Math.min(1, s.heat[i] + f.rate * dt); if (f.up && s.vy[i] < 0) s.vy[i] += f.up * dt; f.n++; } },
  wind(s, f, i, dt) { const ax = Math.abs(s.x[i] - f.x), ay = Math.abs(s.y[i] - f.y); if (ax < f.hw && ay < f.hh) { const m = s.im[i]; s.vx[i] += f.ax * m * dt; s.vy[i] += f.ay * m * dt; f.n++; } },
  // a ring that balls ride round, above the board: only those put into it (fly[i]: which way, and for how long). They get faster lap by lap,
  // and two that meet head-on are a smash (see the ball-ball pass). One that meets nobody leaves at the exit
  ring(s, f, i, dt) {
    const q = s.fly[i]; if (!q) return; const dir = q > 0 ? 1 : -1, age = Math.abs(q) - 1, dx = s.x[i] - f.x, dy = s.y[i] - f.y, d = Math.hypot(dx, dy) || 1e-6, nx = dx / d, ny = dy / d, tx = -ny * dir, ty = nx * dir, v = Math.min(f.v1, f.v0 + f.gain * age);
    f.n++; s.pull[i] = 0; s.fly[i] = dir * (Math.abs(q) + dt); s.x[i] = f.x + nx * f.r; s.y[i] = f.y + ny * f.r; s.vx[i] = tx * v; s.vy[i] = ty * v; // the pipe holds it: it can only go round
    if (f.auto && age > f.autoT) { if (!s.kill.has(i)) { s.kill.add(i); s.booms.push([f, s.x[i], s.y[i], v, true]); } } // in a jackpot the other beam is always there
    else if (age > f.hold && nx * f.ox + ny * f.oy > 0.97) { s.fly[i] = 0; const R = f.wall + s.br[i] + 0.06; s.x[i] = s.sx[i] = f.x + nx * R; s.y[i] = s.sy[i] = f.y + ny * R; s.vx[i] = nx * f.out + tx * f.out * 0.25; s.vy[i] = ny * f.out + ty * f.out * 0.25; s.events.push({ t: 'sensor', id: f.id + 'Out', x: s.x[i], y: s.y[i], ball: s.bid[i], life: s.life[i] }); }
  },
  // a planet: it pulls at what passes and lets it go again. The ball swings round it and leaves another way than it came
  mass(s, f, i, dt) { const dx = f.x - s.x[i], dy = f.y - s.y[i], d2 = dx * dx + dy * dy; if (d2 > f.r * f.r) return; const d = Math.sqrt(d2) || 1e-6, a = f.gm * f.k / Math.max(d2, f.core * f.core) * Math.min(1, (f.r - d) / 1.2) * Math.min(1, Math.hypot(s.vx[i], s.vy[i]) / 60) * dt / d; s.vx[i] += dx * a; s.vy[i] += dy * a; f.n++; }, // (what hardly moves is left alone: nothing hangs under a planet)
  // a ball that has struck `need` nails is awake: it leaves the board and flies to the gate, where it comes down
  home(s, f, i, dt) {
    if (!s.fly[i]) { s.heat[i] = Math.min(1, s.nPin[i] / f.need); if (s.nPin[i] < f.need || !f.live || s.y[i] < f.floor) return; } const dx = f.x - s.x[i], dy = f.y - s.y[i], d = Math.hypot(dx, dy) || 1e-6; f.n++; s.heat[i] = 1;
    if (!s.fly[i]) { s.fly[i] = 1; s.vx[i] *= 0.3; s.vy[i] = Math.max(s.vy[i], 0) * 0.3 + 60; s.events.push({ t: 'sensor', id: f.id + 'Up', x: s.x[i], y: s.y[i], ball: s.bid[i], life: s.life[i] }); }
    s.fly[i] += dt; if (d < 0.45) { s.fly[i] = 0; s.nPin[i] = 0; s.x[i] = s.sx[i] = f.x; s.y[i] = s.sy[i] = f.y; s.vx[i] = (Math.random() - 0.5) * f.spread; s.vy[i] = -30; s.events.push({ t: 'sensor', id: f.id + 'In', x: f.x, y: f.y, ball: s.bid[i], life: s.life[i] }); return; }
    const rise = Math.min(1, (s.fly[i] - 1) / 0.5), k = Math.min(1, f.grip * rise * dt), v = Math.min(f.v, d * 9 + 30); s.pull[i] = 0; s.vx[i] += (dx / d * v - s.vx[i]) * k; s.vy[i] += (dy / d * v - s.vy[i]) * k;
  },
};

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
    this.sx = new Float32Array(c); this.sy = new Float32Array(c); this.sat = new Float32Array(c); // where the ball last was a centimetre from, and for how long
    this.rot = new Float64Array(c); this.rx = new Float64Array(c); // spin angle & axis tilt for visuals
    this.w = new Float64Array(c); // spin about the board normal (rad/s), coupled to contacts by friction
    // what each ball is made of (index into matter), its radius now, 1 / mass, bounce, heat 0 … 1 · the pull of gravity on it and how fast its time runs, in this substep · until when no portal takes it
    this.matter = (layout.matter || [STEEL]).map(m => ({ ...STEEL, ...m })); this.form = new Uint8Array(c); this.br = new Float64Array(c).fill(this.matter[0].r); this.im = new Float64Array(c).fill(1); this.be = new Float64Array(c).fill(1); this.heat = new Float32Array(c); this.pull = new Float64Array(c).fill(1); this.pace = new Float64Array(c).fill(1); this.port = new Float64Array(c); this.made = new Float32Array(c); this.sizes = layout.sizes || []; this.fly = new Float64Array(c); this.curl = new Float32Array(c); this.kill = new Set(); this.booms = []; this.hist = null; this.rw = null; this.nodes = []; this.grow = layout.grow ? { ...layout.grow, on: false } : null; this.swing = layout.swing ? { ...layout.swing, a: 0, w: 0, cool: 0, side: 0, auto: false } : null; this.waves = []; // swing: a bell that hangs on the board and swings · waves: the rings of sound it has sent out // fly: not 0 while it is off the board (in a pipe, in the air): nothing on the board touches it · curl: how fast its way bends (rad/s) · kill, booms: see _reap · hist, rw: see remember · nodes, grow: the balls that froze to the tree // made: seconds since it became what it is · sizes: the kinds of ball in order of size
    this.fields = (layout.fields || []).map(f => ({ on: true, n: 0, ...f })); this.odd = !!layout.matter || this.fields.length > 0; this.cool = layout.cool ?? 0.12; // n: balls in it now · odd: other laws than those of a pachinko hall · cool: heat a ball loses in a second
    this.turn = 0; this.turnV = 0; this.ux = 0; this.uy = 1; this.sway = { x: 0, y: 0 }; this.quakes = []; // the cabinet's angle (rad, against the clock) and how fast it turns, the way up in the board's own frame · how far a quake has pushed the cabinet (cm)
    const big = Math.max(...this.matter.map(m => m.r)), room = Math.max(0.7, big + 0.15); this.room = room; this.ringF = this.fields.find(f => f.kind === 'ring') || null; this.bc = Math.max(1.2, big * 2 + 0.1); this.bw = Math.ceil(60 / this.bc - 1e-9); this.bh = Math.ceil(69.6 / this.bc - 1e-9);
    this.ride = new Float32Array(c); // seconds left in which a moving part is holding the ball (a cup, a trough): lying still there is not a stall
    this.n = 0;
    this.events = []; this.hits = [];
    this.pending = [];
    this.time = 0;
    this.segs = layout.segs.map(s => { const o = SEG({ mu: 0.28, e: 0.3, r: 0.1, enabled: true, ...s }); o.ex = o.bx - o.ax; o.ey = o.by - o.ay; o.l2 = o.ex * o.ex + o.ey * o.ey; return o; });
    this.circs = layout.circs.map(s => CIRC({ e: 0.45, mu: 0.22, enabled: true, w: 0, a: 0, ...s }));
    this.spinners = this.circs.filter(c => c.spin); // bumpers whose printed face turns when struck (visual only)
    this.bells = this.circs.filter(c => c.bell);
    this.wm = layout.windmills.map(w => ({ w: 0, a: Math.random() * 6, I: 6, blades: 3, len: 2.2, ...w }));
    // moving parts (wings, wheels, carts, troughs): a rigid shape of rails and discs in its own frame, turning about (x, y) or
    // sliding. `drive` says what moves it (see _drive). I = Infinity: balls cannot push it; otherwise they can.
    this.movers = (layout.movers || []).map(m => {
      const o = { a: 0, w: 0, vx: 0, vy: 0, t: 0, I: Infinity, on: false, ...m, ox: m.x, oy: m.y };
      o.segs = (m.segs || []).map(s => ({ r: 0.1, e: 0.3, mu: 0.28, ...s, l2: (s.bx - s.ax) ** 2 + (s.by - s.ay) ** 2 || 1e-9 })); o.circs = (m.circs || []).map(c => ({ e: 0.45, mu: 0.22, ...c }));
      const far = Math.max(0, ...o.segs.flatMap(s => [Math.hypot(s.ax, s.ay) + s.r, Math.hypot(s.bx, s.by) + s.r]), ...o.circs.map(c => Math.hypot(c.x, c.y) + c.r)) + big; o.R2 = far * far; this._drive(o, 0); return o;
    });
    // each ball sets off each gate once: one flag bit per gate, and gates with the same `share` count as one
    const bits = {}, bitOf = s => { if (s.kind !== 'gate' && s.kind !== 'string' && !s.reach) return 0; const k = s.share ?? s.id, n = Object.keys(bits).length; if (!(k in bits)) { if (n > 30) throw new Error('more than 31 gates on one board'); bits[k] = 1 << n; } return bits[k]; };
    this.sensors = layout.sensors.map(s => SENSOR({ active: true, ...s, bit: bitOf(s), mv: s.m ? this.movers.find(m => m.id === s.m) : null, ...(s.kind === 'string' ? { ex: s.bx - s.ax, ey: s.by - s.ay, l2: (s.bx - s.ax) ** 2 + (s.by - s.ay) ** 2 } : {}) }));
    for (const s of this.sensors) if (s.kind === 'portal') { const q = s.out = this.sensors.find(o => o.id === s.to), a = q.a - s.a + Math.PI; s.c = Math.cos(a); s.s = Math.sin(a); } // a: which way a portal faces. What goes in comes out of the other one, turned with it
    for (const s of this.segs) if (s.need) s.needBit = this.sensors.find(q => q.id === s.need).bit; // one-way walls
    // what a ball in each cell can touch: rails, nails and bumpers, windmills, and the fixed sensors
    const cells = () => Array.from({ length: GW * GH }, () => []); this.gSeg = cells(); this.gCirc = cells(); this.gWind = cells(); this.gSens = cells();
    for (const s of this.segs) this._insert(this.gSeg, s, Math.min(s.ax, s.bx), Math.min(s.ay, s.by), Math.max(s.ax, s.bx), Math.max(s.ay, s.by), s.r + room);
    for (const c of this.circs) this._insert(this.gCirc, c, c.x, c.y, c.x, c.y, c.r + room);
    for (const m of this.wm) this._insert(this.gWind, m, m.x, m.y, m.x, m.y, m.len + room + 0.3);
    for (const s of this.sensors) if (s.kind === 'string') this._insert(this.gSens, s, Math.min(s.ax, s.ax + s.ex), Math.min(s.ay, s.ay + s.ey), Math.max(s.ax, s.ax + s.ex), Math.max(s.ay, s.ay + s.ey), room + 0.4); else if (!s.mv) { const h = s.reach ?? s.r; this._insert(this.gSens, s, s.x - (h ?? s.hw), s.y - (h ?? s.hh), s.x + (h ?? s.hw), s.y + (h ?? s.hh), 0); }
    this.riding = this.sensors.filter(s => s.mv); // carried by moving parts
    this.head = new Int32Array(this.bw * this.bh).fill(-1); this.next = new Int32Array(c); this.cell = new Int32Array(c); // head is all -1 between steps
  }
  _insert(grid, o, x0, y0, x1, y1, m) {
    const i0 = Math.max(0, Math.floor((x0 - m - GX0) / CELL)), i1 = Math.min(GW - 1, Math.floor((x1 + m - GX0) / CELL));
    const j0 = Math.max(0, Math.floor((y0 - m - GY0) / CELL)), j1 = Math.min(GH - 1, Math.floor((y1 + m - GY0) / CELL));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) grid[i * GH + j].push(o);
  }
  setGroup(name, on) {
    for (const s of this.segs) if (s.group === name) s.enabled = on;
    for (const s of this.circs) if (s.group === name) s.enabled = on;
  }
  sensor(id) { return this.sensors.find(s => s.id === id); }
  mover(id) { return this.movers.find(m => m.id === id); }
  // balls still on their way somewhere: everything but the ones lying in a trough or cup until it tips
  get loose() { let k = this.pending.length; for (let i = 0; i < this.n; i++) if (!(this.ride[i] > 0)) k++; return k; }
  spawn(x, y, vx, vy, w = 0, carry = null) {
    if (this.n >= this.cap) return -1;
    const i = this.n++; this.w[i] = w; this.ride[i] = 0;
    this.bid[i] = carry ? carry.ball : this.nextId++; this.nPin[i] = carry ? carry.pins : 0; this.peak[i] = carry ? carry.peak : y; this.slow[i] = 0; this.slowMax[i] = carry ? carry.slowMax : 0; this.life[i] = carry ? carry.life : 0;
    this.x[i] = this.sx[i] = x; this.y[i] = this.sy[i] = y; this.sat[i] = 0; this.vx[i] = vx; this.vy[i] = vy; this.age[i] = 0; this.flags[i] = 0;
    this.rot[i] = Math.random() * 6.28; this.rx[i] = Math.random() * 6.28; this.fly[i] = 0; this.curl[i] = 0;
    if (this.odd) { this.become(i, carry?.form ?? 0); this.br[i] = this.matter[this.form[i]].r; this.heat[i] = carry?.heat ?? 0; this.pull[i] = this.matter[this.form[i]].gravity; this.pace[i] = 1; this.port[i] = 0; this.made[i] = this.matter[this.form[i]].pop ? 0 : 9; }
    return i;
  }
  // does a ball that still spins from its shot hold this one? (it lets go within a second or two; only on boards with other laws)
  _pinned(i) { const { x, y, br, w } = this; for (let j = 0; j < this.n; j++) if (j !== i && Math.abs(w[j]) > 25 && (x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2 < (br[i] + br[j] + 0.06) ** 2) return true; return false; }
  // ball i turns into something else; it grows or shrinks to its new size in the next moments
  become(i, k) { const m = this.matter[k]; this.form[i] = k; this.made[i] = 0; this.im[i] = 1 / m.mass; this.be[i] = m.bounce; }
  field(id) { return this.fields.find(f => f.id === id); }
  // the room shakes: power 1 is a jolt that throws balls about
  quake(power = 1, time = 0.9) { this.quakes.push({ t: 0, T: time, p: power, a: Math.random() * 6.28 }); }
  _remove(i) {
    const l = --this.n;
    if (i !== l) {
      this.x[i] = this.x[l]; this.y[i] = this.y[l]; this.vx[i] = this.vx[l]; this.vy[i] = this.vy[l];
      this.age[i] = this.age[l]; this.flags[i] = this.flags[l]; this.rot[i] = this.rot[l]; this.rx[i] = this.rx[l]; this.w[i] = this.w[l]; this.ride[i] = this.ride[l];
      this.bid[i] = this.bid[l]; this.nPin[i] = this.nPin[l]; this.peak[i] = this.peak[l]; this.slow[i] = this.slow[l]; this.slowMax[i] = this.slowMax[l]; this.life[i] = this.life[l]; this.sx[i] = this.sx[l]; this.sy[i] = this.sy[l]; this.sat[i] = this.sat[l];
      if (this.odd) { this.form[i] = this.form[l]; this.br[i] = this.br[l]; this.im[i] = this.im[l]; this.be[i] = this.be[l]; this.heat[i] = this.heat[l]; this.pull[i] = this.pull[l]; this.pace[i] = this.pace[l]; this.port[i] = this.port[l]; this.made[i] = this.made[l]; this.fly[i] = this.fly[l]; this.curl[i] = this.curl[l]; }
    }
  }
  stats(i) { return { ball: this.bid[i], pins: this.nPin[i], peak: +this.peak[i].toFixed(1), slowMax: +this.slowMax[i].toFixed(2), life: +this.life[i].toFixed(2), ...(this.odd ? { form: this.form[i], heat: this.heat[i] } : {}) }; }
  clear() { this.n = 0; this.pending.length = 0; this.kill.clear(); this.booms.length = 0; this.rw = null; if (this.hist) this.hist.length = 0; }

  step(dt) {
    this.time += dt; if (this.rw) return this._rewinding(dt);
    const { x, y, vx, vy } = this;
    // pending warps
    for (let k = this.pending.length - 1; k >= 0; k--) {
      const p = this.pending[k];
      if ((p.t -= dt) > 0) continue;
      this.pending.splice(k, 1);
      // a ball leaving a bowl: hole 0 keeps it (the V hole), any other drops it back into play below
      if (p.bowl && p.hole === 0) { this.events.push({ t: 'sensor', id: p.bowl.id + 'V', x: p.bowl.x, y: p.bowl.y, end: true, ...p.carry }); continue; }
      if (p.fire) { // a cannon: the ball leaves along the barrel as it points now
        const m = this.mover(p.fire.barrel), v = p.fire.speed * (1 + (Math.random() - 0.5) * (p.fire.scatter ?? 0.02)); p.x = m.x + m.c * p.fire.muzzle; p.y = m.y + m.s * p.fire.muzzle; p.vx = m.c * v; p.vy = m.s * v;
        this.events.push({ t: 'fire', id: p.fire.id, x: p.x, y: p.y });
      }
      const i = this.spawn(p.x, p.y, p.vx, p.vy, 0, p.carry); if (i >= 0) this.flags[i] |= p.flags || 0;
      if (p.bowl) this.events.push({ t: 'sensor', id: p.bowl.id + 'Miss', x: p.x, y: p.y, ball: p.carry.ball, life: p.carry.life });
    }
    // windmills
    for (const m of this.wm) { m.w -= m.w * 0.5 * dt; if (Math.abs(m.w) < 1e-4) m.w = 0; if (m.w > 18) m.w = 18; if (m.w < -18) m.w = -18; m.a += m.w * dt; }
    for (const c of this.spinners) { c.w -= c.w * 1.1 * dt; c.a += c.w * dt; }
    if (this.swing) this._swing(dt);
    for (const c of this.bells) if (c.w || c.a) { c.w += (-90 * c.a - 2.2 * c.w) * dt; c.a += c.w * dt; if (Math.abs(c.w) + Math.abs(c.a) < 1e-3) c.w = c.a = 0; } // hangs from its top and rings down
    for (const m of this.movers) this._drive(m, dt);
    const g = this.g; this._gdt = g * dt; const odd = this.odd || this.turn !== 0 || this.turnV !== 0 || this.quakes.length > 0; if (odd) { this._world(dt); if (this.kill.size) this._reap(); } else if (this.uy !== 1) { this.ux = 0; this.uy = 1; }
    const { ux, uy, pull, pace } = this, tv = this.turnV;
    for (let i = 0; i < this.n; i++) {
      const h = odd ? dt * pace[i] : dt; this.age[i] += h; this.life[i] += h; if (y[i] > this.peak[i]) this.peak[i] = y[i];
      // a ball that stays within a centimetre for a second is reported once as stuck, with where it sat, however often it was shaken
      if (this.ride[i] > 0 || (x[i] - this.sx[i]) ** 2 + (y[i] - this.sy[i]) ** 2 > 1) { this.sx[i] = x[i]; this.sy[i] = y[i]; this.sat[i] = 0; }
      else { const was = this.sat[i]; this.sat[i] += h; if (this.sat[i] > this.slowMax[i]) this.slowMax[i] = this.sat[i]; if (was < 1 && this.sat[i] >= 1) this.events.push({ t: 'stuck', ball: this.bid[i], x: x[i], y: y[i], life: this.life[i] }); }
      if (this.ride[i] > 0) { this.ride[i] -= dt; this.slow[i] = 0; } else if (odd && (this.matter[this.form[i]].pop || tv || uy < 0.98 || pace[i] < 0.9 || Math.abs(this.w[i]) > 25)) { this.slow[i] = 0; this.sat[i] = 0; } else if (vx[i] * vx[i] + vy[i] * vy[i] < 16) this.slow[i] += h; else this.slow[i] = 0;
      if (odd) { // gravity as this ball feels it on a board that may be turning
        const a = g * pull[i] * h, k = this.matter[this.form[i]].drag * h, wx = vx[i], wy = vy[i]; vx[i] -= a * ux + wx * k; vy[i] -= a * uy + wy * k; if (tv) { vx[i] += (2 * tv * wy + tv * tv * x[i]) * h; vy[i] += (tv * tv * y[i] - 2 * tv * wx) * h; }
      } else { vy[i] -= g * dt; vx[i] -= vx[i] * 0.03 * dt; vy[i] -= vy[i] * 0.03 * dt; }
      if (vx[i] * vx[i] + vy[i] * vy[i] > MAXV * MAXV) { const sp = Math.hypot(vx[i], vy[i]); this.clamps++; vx[i] *= MAXV / sp; vy[i] *= MAXV / sp; }
      x[i] += vx[i] * h; y[i] += vy[i] * h;
      this.w[i] -= this.w[i] * 0.05 * h; this.rot[i] += this.w[i] * h;
    }
    // moving parts first, fixed ones after: a ball pinched between the two ends up on the right side of the wall
    for (const m of this.movers) for (let i = 0; i < this.n; i++) if (!this.fly[i]) this._mover(i, m);
    // static colliders
    for (let i = 0; i < this.n; i++) {
      if (this.fly[i]) continue;
      const ci = Math.floor((x[i] - GX0) / CELL), cj = Math.floor((y[i] - GY0) / CELL);
      if (ci < 0 || cj < 0 || ci >= GW || cj >= GH) continue;
      const h = ci * GH + cj, segs = this.gSeg[h], circs = this.gCirc[h], wind = this.gWind[h];
      for (let k = 0; k < segs.length; k++) { const o = segs[k]; if (o.enabled && !(o.needBit && !(this.flags[i] & o.needBit)) && !(o.fit && (o.fit > 0 ? this.br[i] < o.fit : this.br[i] > -o.fit))) this._seg(i, o); } // fit: a grating smaller balls drop through, or (below 0) a sprung lid only bigger ones push open
      for (let k = 0; k < circs.length; k++) if (circs[k].enabled) this._circ(i, circs[k]);
      for (let k = 0; k < wind.length; k++) this._wind(i, wind[k]);
    }
    if (this.swing) for (let i = 0; i < this.n; i++) if (!this.fly[i]) this._toller(i);
    if (this.kill.size) this._reap();
    // ball-ball
    if (!this.noBB && this.n > 1) {
    const { head, next, cell, br, im, bc: BC, bw: BW, bh: BH } = this;
    for (let i = 0; i < this.n; i++) {
      const bx = Math.floor((x[i] - BX0) / BC), by = Math.floor((y[i] - BY0) / BC);
      if (bx < 0 || by < 0 || bx >= BW || by >= BH) { next[i] = cell[i] = -1; continue; }
      const h = bx * BH + by; next[i] = head[h]; head[h] = i; cell[i] = h;
    }
    for (let i = 0; i < this.n; i++) {
      const bx = Math.floor((x[i] - BX0) / BC), by = Math.floor((y[i] - BY0) / BC);
      if (bx < 1 || by < 1 || bx >= BW - 1 || by >= BH - 1) continue;
      for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) {
        for (let j = head[(bx + ax) * BH + by + ay]; j >= 0; j = next[j]) {
          if (j <= i) continue;
          const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy, D = br[i] + br[j];
          if (d2 >= D * D || d2 < 1e-9) continue;
          const fi = this.fly[i], fj = this.fly[j]; if (!fi !== !fj) continue; // one is on the board, the other over it
          if (fi * fj < 0 && this.ringF) { if (!this.kill.has(i) && !this.kill.has(j)) { this.kill.add(i); this.kill.add(j); this.booms.push([this.ringF, (x[i] + x[j]) / 2, (y[i] + y[j]) / 2, Math.hypot(vx[j] - vx[i], vy[j] - vy[i]) / 2, false]); } continue; } // two beams, head-on
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, mi = im[i], mj = im[j], half = 1 / (mi + mj), ov = (D - d) * half; // half: with balls of one kind each takes its half
          x[i] -= nx * ov * mi; y[i] -= ny * ov * mi; x[j] += nx * ov * mj; y[j] += ny * ov * mj;
          const rv = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
          if (rv < 0) {
            const jj = -(1 + (rv > -E_REST ? 0 : 0.7)) * rv * half; vx[i] -= jj * nx * mi; vy[i] -= jj * ny * mi; vx[j] += jj * nx * mj; vy[j] += jj * ny * mj;
            // steel on steel: light friction couples the two spins
            const tx = -ny, ty = nx, w = this.w, ri = br[i], rj = br[j], sl = (vx[j] - vx[i]) * tx + (vy[j] - vy[i]) * ty - (ri === rj ? (w[i] + w[j]) * ri : w[i] * ri + w[j] * rj); let jt = -sl * SLIP * half; const lim = 0.12 * jj; if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
            vx[i] -= jt * tx * mi; vy[i] -= jt * ty * mi; vx[j] += jt * tx * mj; vy[j] += jt * ty * mj; w[i] -= jt * mi / (KI * ri); w[j] -= jt * mj / (KI * rj);
            if (rv < -60) this.hit('ball', x[i], y[i], -rv, undefined, i);
          }
        }
      }
    }
    for (let i = 0; i < this.n; i++) if (cell[i] >= 0) head[cell[i]] = -1;
    if (this.kill.size) this._reap();
    }
    // anti-stall: a ball resting on a pin for a while gets a tiny shake (logged as a 'bump' with where it sat)
    for (let i = 0; i < this.n; i++) {
      // only a ball that has sat almost still for 0.35 s is shaken, so balls merely rolling slowly are left alone
      if (this.nudge && this.slow[i] > 0.35) { if (odd && this._pinned(i)) this.slow[i] = 0; else if (Math.random() < 0.02) { this.slow[i] = 0; this.events.push({ t: 'bump', ball: this.bid[i], x: x[i], y: y[i], life: this.life[i] }); vx[i] += (Math.random() - 0.5) * 60; if (uy === 1) vy[i] += 20; else { vx[i] += 20 * ux; vy[i] += (Math.random() - 0.5) * 60 + 20 * uy; } } }
    }
    // sensors / out
    const outY = this.L.outY;
    for (let i = this.n - 1; i >= 0; i--) {
      if (y[i] < outY || y[i] > 40 || Math.abs(x[i]) > 30) { this.events.push({ t: 'out', x: x[i], y: y[i], ...this.stats(i) }); this._remove(i); continue; }
      if (this.fly[i]) continue;
      const ci = Math.floor((x[i] - GX0) / CELL), cj = Math.floor((y[i] - GY0) / CELL), near = ci < 0 || cj < 0 || ci >= GW || cj >= GH ? this.riding : this.gSens[ci * GH + cj], nn = near.length, all = near === this.riding ? nn : nn + this.riding.length;
      for (let q = 0; q < all; q++) {
        const s = q < nn ? near[q] : this.riding[q - nn]; if (!s.active) continue;
        let px = x[i], py = y[i]; if (s.mv) { const m = s.mv, dx = px - m.x, dy = py - m.y; px = dx * m.c + dy * m.s; py = dy * m.c - dx * m.s; } // carried by a moving part
        if (s.reach) { // a magnet: pulls at balls near it, but not at one it has already let go
          if (this.flags[i] & s.bit) continue; const dx = s.x - px, dy = s.y - py, d = Math.hypot(dx, dy) || 1e-6; if (d < s.reach) { const u = 1 - d / s.reach, a = s.pull * u * dt / d, k = 1 - Math.min(0.5, s.drag * u * dt); vx[i] = vx[i] * k + dx * a; vy[i] = vy[i] * k + dy * a; }
        }
        if (s.kind === 'string') { // a beam of light: sounds each time a ball breaks it, not while it stays in it
          let t = ((px - s.ax) * s.ex + (py - s.ay) * s.ey) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(px - s.ax - s.ex * t, py - s.ay - s.ey * t), was = this.flags[i] & s.bit;
          if (d < this.br[i]) { if (!was) { this.flags[i] |= s.bit; this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], at: t, speed: Math.hypot(vx[i], vy[i]), ball: this.bid[i], life: this.life[i] }); } } else if (was && d > this.br[i] + 0.3) this.flags[i] &= ~s.bit; continue;
        }
        const inside = s.r !== undefined ? Math.hypot(px - s.x, py - s.y) < s.r : (Math.abs(px - s.x) < s.hw && Math.abs(py - s.y) < s.hh);
        if (!inside) continue;
        if (s.kind === 'hole') { // a round hole in the table: the rim pulls at a ball crossing it, and a slow one drops in and stays
          const dx = s.x - px, dy = s.y - py, sp = Math.hypot(vx[i], vy[i]);
          if (sp > s.v) { vx[i] += (dx * s.pull - vx[i] * s.drag) * dt; vy[i] += (dy * s.pull - vy[i] * s.drag) * dt; continue; }
          s.active = false; this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], end: true, ...this.stats(i) }); this._remove(i); break;
        }
        if (s.kind === 'gate') { if (this.flags[i] & s.bit) continue; this.flags[i] |= s.bit; if (s.flip) { const m = this.mover(s.flip); m.on = !m.on; } this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], ball: this.bid[i], life: this.life[i] }); }
        else if (s.kind === 'change') { // turns it into `to`, or makes it one size bigger or smaller (by), and may make several of it (split)
          const was = this.form[i]; if (this.port[i] > this.time || s.from !== undefined && s.from !== was) continue; let to = s.to; if (s.by) { const k = this.sizes.indexOf(was); if (k < 0) continue; to = this.sizes[Math.min(this.sizes.length - 1, Math.max(0, k + s.by))]; }
          if (to === was) continue; this.port[i] = this.time + 0.4; this.become(i, to); this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], form: to, was, ball: this.bid[i], life: this.life[i] });
          for (let k = 1; k < (s.split ?? 1); k++) { const a = (k % 2 ? 1 : -1) * Math.ceil(k / 2), sp = Math.hypot(vx[i], vy[i]) || 1, j = this.spawn(x[i] - vy[i] / sp * a * 0.8, y[i] + vx[i] / sp * a * 0.8, vx[i] - vy[i] * a * 0.1, vy[i] + vx[i] * a * 0.1); if (j >= 0) { this.become(j, to); this.br[j] = this.matter[to].r; this.port[j] = this.port[i]; this.flags[j] = this.flags[i]; } }
        }
        else if (s.kind === 'warm') { if (this.heat[i] < 0.25 || py - s.y > s.top - Math.abs(px - s.x) * s.roof) continue; const q = this.heat[i]; this.heat[i] = 0; vy[i] = Math.max(vy[i], 0) + 130 * q; /* the steam under it throws it up */ this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], heat: q, ball: this.bid[i], life: this.life[i] }); } // ice takes the heat of what touches it
        else if (s.kind === 'portal') { // in here, out there, as fast as before
          if (this.port[i] > this.time) continue; const q = s.out, dx = px - s.x, dy = py - s.y, a = vx[i], b = vy[i]; this.port[i] = this.time + 0.35;
          x[i] = this.sx[i] = q.x + dx * s.c - dy * s.s; y[i] = this.sy[i] = q.y + dx * s.s + dy * s.c; vx[i] = a * s.c - b * s.s; vy[i] = a * s.s + b * s.c; this.events.push({ t: 'sensor', id: s.id, x: px, y: py, tx: x[i], ty: y[i], ball: this.bid[i], life: this.life[i] }); break;
        }
        else if (s.kind === 'return') { if (this.age[i] < 0.6) continue; this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], end: true, ...this.stats(i) }); this._remove(i); break; }
        else if (s.kind === 'warp') {
          if (s.reach) this.flags[i] |= s.bit;
          const T = (s.pAccept !== undefined && Math.random() > s.pAccept) ? { tx: s.alt.x, ty: s.alt.y, spread: s.alt.spread, side: s.alt.side } : s;
          this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], accept: T === s, delay: s.delay ?? 0.5, ball: this.bid[i], life: this.life[i] });
          this.pending.push({ t: s.delay ?? 0.5, x: T.tx + (T.spread ? (Math.random() - 0.5) * T.spread : 0) + (T.side ? (Math.random() < 0.5 ? -1 : 1) * (T.side[0] + Math.random() * (T.side[1] - T.side[0])) : 0), y: T.ty, vx: s.tvx ?? 0, vy: s.tvy ?? 0, flags: this.flags[i], carry: this.stats(i), fire: s.fire, path: T === s ? s.path : null, dur: s.delay ?? 0.5 }); this._remove(i); break;
        } else if (s.kind === 'bowl') {
          // the ball circles the bowl for `delay` seconds, then drops through one of the holes (picked now, so the renderer can aim the orbit)
          const hole = s.pV !== undefined ? (Math.random() < s.pV ? 0 : 1 + ((Math.random() * (s.holes - 1)) | 0)) : (Math.random() * s.holes) | 0;
          this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], delay: s.delay, hole, ball: this.bid[i], life: this.life[i] });
          this.pending.push({ t: s.delay, bowl: s, hole, x: s.tx + (Math.random() - 0.5) * 1.2, y: s.ty, vx: (Math.random() - 0.5) * 40, vy: -15, flags: this.flags[i], carry: this.stats(i) }); this._remove(i); break;
        } else { this.events.push({ t: 'sensor', id: s.id, x: x[i], y: y[i], end: true, ...this.stats(i) }); this._remove(i); break; }
      }
    }
    if (this.hist && (this.histT += dt) >= 1 / 60) { this.histT = 0; this._record(); }
  }
  // One substep of a board where not everything is as usual: which way is down, how heavy each ball is, how fast its time runs, its size and its heat
  _world(dt) {
    this.turn += this.turnV * dt; const { x, y, vx, vy, pull, pace, form, matter, br, heat, n } = this, turned = this.turn !== 0 || this.turnV !== 0; this.ux = turned ? Math.sin(this.turn) : 0; this.uy = turned ? Math.cos(this.turn) : 1;
    let qx = 0, qy = 0; if (this.quakes.length) { // the cabinet is pushed about, the balls are not: seen from the board they jump the other way
      let sx = 0, sy = 0; for (const q of this.quakes) { q.t += dt; const e = q.p * Math.max(0, 1 - q.t / q.T) ** 2, a = 57 * q.t + q.a, b = 71 * q.t + q.a * 1.7, u = 0.34 * e * Math.sin(a), v = 0.24 * e * Math.sin(b); sx += u; sy += v; qx += 3249 * u; qy += 5041 * v; } this.quakes = this.quakes.filter(q => q.t < q.T); this.sway.x = this.quakes.length ? sx : 0; this.sway.y = this.quakes.length ? sy : 0;
    }
    const grow = 2.4 * dt, cool = this.cool * dt; for (let i = 0; i < n; i++) {
      const m = matter[form[i]], d = m.r - br[i]; pull[i] = m.gravity; pace[i] = 1; if (d !== 0) br[i] = Math.abs(d) <= grow ? m.r : br[i] + Math.sign(d) * grow; if (heat[i] > 0) heat[i] = Math.max(0, heat[i] - cool); vx[i] += qx * dt; vy[i] += qy * dt; const cu = this.curl[i]; if (cu) { const a = cu * dt, co = Math.cos(a), si = Math.sin(a), u = vx[i]; vx[i] = u * co - vy[i] * si; vy[i] = u * si + vy[i] * co; this.curl[i] = Math.abs(cu) < 0.4 ? 0 : cu * (1 - 0.9 * dt); } if ((this.made[i] += dt) > m.pop) { this.become(i, 0); this.events.push({ t: 'sensor', id: 'pop', x: x[i], y: y[i], ball: this.bid[i], life: this.life[i] }); }
    }
    for (const f of this.fields) { f.n = 0; if (f.on) for (let i = 0; i < n; i++) FIELD[f.kind](this, f, i, dt); }
  }
  // What moves a part, once per substep:
  //   spin   turns at `speed`                       swing  rocks `amp` either side of `mid`, one cycle per `period`
  //   slide  runs dx, dy either side of its place   flap   goes to angle `open` while `on`, else to `shut`, at `rate`
  //   free   turns under the balls' weight plus its own `torque`, between the stops `lo` and `hi`
  _drive(m, dt) {
    m.t += dt; const TAU = 6.283185307;
    if (m.drive === 'spin') { m.w = m.speed; m.a += m.w * dt; if (m.a > TAU) m.a -= TAU; else if (m.a < -TAU) m.a += TAU; }
    else if (m.drive === 'swing') { const k = TAU / m.period, p = k * m.t + (m.phase || 0); m.a = m.mid + m.amp * Math.sin(p); m.w = m.amp * k * Math.cos(p); }
    else if (m.drive === 'slide') { const k = TAU / m.period, p = k * m.t + (m.phase || 0), s = Math.sin(p), v = k * Math.cos(p); m.x = m.ox + m.dx * s; m.y = m.oy + (m.dy || 0) * s; m.vx = m.dx * v; m.vy = (m.dy || 0) * v; }
    else if (m.drive === 'flap') { const to = m.on ? m.open : m.shut, d = to - m.a, s = m.rate * dt; if (Math.abs(d) <= s || !dt) { m.a = to; m.w = 0; } else { m.w = d > 0 ? m.rate : -m.rate; m.a += m.w * dt; } }
    else if (m.drive === 'free') {
      if (dt) { m.w += (m.torque || 0) / m.I * dt; m.w -= m.w * (m.damp ?? 0.6) * dt; m.a += m.w * dt; }
      const lo = m.lo ?? -Infinity, hi = m.hi ?? Infinity, b = m.bounce ?? 0.25;
      if (m.a < lo) { m.a = lo; if (m.w < 0) this._stop(m, 'lo', b); } else if (m.a > hi) { m.a = hi; if (m.w > 0) this._stop(m, 'hi', b); }
    }
    else if (m.drive === 'orbit') { const k = TAU / m.period, p = k * m.t + (m.phase || 0); m.x = m.ox + m.R * Math.cos(p); m.y = m.oy + m.R * Math.sin(p); m.vx = -m.R * k * Math.sin(p); m.vy = m.R * k * Math.cos(p); } // goes round (ox, oy) and stays upright, like the car of a big wheel
    m.c = Math.cos(m.a); m.s = Math.sin(m.a);
  }
  // a free part reaching its stop: knocks if it came with some speed (the clonk of the bamboo)
  _stop(m, side, b) { if (Math.abs(m.w) > 1.2) this.events.push({ t: 'knock', id: m.id, side, speed: Math.abs(m.w) }); m.w = Math.abs(m.w) > 0.4 ? -m.w * b : 0; }
  _mover(i, m) {
    const { x, y } = this, dx = x[i] - m.x, dy = y[i] - m.y; if (dx * dx + dy * dy > m.R2) return;
    let lx = dx * m.c + dy * m.s, ly = dy * m.c - dx * m.s, hit = false; const br = this.br[i];
    for (const g of m.segs) {
      const ex = g.bx - g.ax, ey = g.by - g.ay; let t = ((lx - g.ax) * ex + (ly - g.ay) * ey) / g.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = g.ax + ex * t, py = g.ay + ey * t, qx = lx - px, qy = ly - py, R = br + g.r, d2 = qx * qx + qy * qy; if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = qx / d, ny = qy / d; lx = px + nx * R; ly = py + ny * R; hit = true; this._push(i, m, g, px, py, nx, ny);
    }
    for (const g of m.circs) {
      const qx = lx - g.x, qy = ly - g.y, R = br + g.r, d2 = qx * qx + qy * qy; if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = qx / d, ny = qy / d; lx = g.x + nx * R; ly = g.y + ny * R; hit = true; this._push(i, m, g, g.x + nx * g.r, g.y + ny * g.r, nx, ny);
    }
    if (hit) { x[i] = m.x + lx * m.c - ly * m.s; y[i] = m.y + lx * m.s + ly * m.c; if (m.carry) this.ride[i] = 0.2; else if (m.wheel) this.slow[i] = 0; } // on a notched wheel it waits for the next notch
  }
  // contact with a moving part at local point (px, py), local normal (lnx, lny)
  _push(i, m, g, px, py, lnx, lny) {
    const { vx, vy } = this, rx = px * m.c - py * m.s, ry = px * m.s + py * m.c, nx = lnx * m.c - lny * m.s, ny = lnx * m.s + lny * m.c;
    const svx = m.vx - m.w * ry, svy = m.vy + m.w * rx, vn = (vx[i] - svx) * nx + (vy[i] - svy) * ny;
    if (vn < 0) {
      const rn = rx * ny - ry * nx, im = this.im[i], j = -(1 + (vn > -E_REST ? 0 : g.e * this.be[i])) * vn / (im + rn * rn / m.I);
      vx[i] += j * im * nx; vy[i] += j * im * ny; m.w -= j * rn / m.I;
      this._friction(i, nx, ny, j * im, g.mu, svx, svy);
      if (vn < -35) this.hit(m.sound || 'wall', this.x[i], this.y[i], -vn);
    } else if (vn < 30) this._friction(i, nx, ny, 0, g.mu, svx, svy);
  }
  // Coulomb friction at a contact with normal (nx,ny): trades sliding for spin (and back), so balls roll
  // along rails at 5/7 g, pick up spin off nails and kick sideways when a spinning ball lands.
  _friction(i, nx, ny, jn, mu, svx = 0, svy = 0) {
    const { vx, vy, w } = this, tx = -ny, ty = nx, br = this.br[i], on = this.pull[i] * this.pace[i] * (nx * this.ux + ny * this.uy); // on: the share of its weight the ball leans on this with
    const slip = (vx[i] - svx) * tx + (vy[i] - svy) * ty - w[i] * br;
    const lim = mu * (jn + this._gdt * Math.max(0, on)); let jt = -slip * SLIP; if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
    vx[i] += jt * tx; vy[i] += jt * ty; w[i] -= jt / (KI * br);
  }
  // ---- time that can run back. A board asks for it with remember(): the balls as they were, 60 times a second, for so many seconds
  remember(seconds) { this.hist = []; this.histMax = Math.ceil(seconds * 60); this.histT = 0; }
  _record() {
    const n = this.n, a = new Float64Array(n * 11), M = this.movers, W = this.wm, m = new Float64Array(M.length * 2 + W.length); for (let i = 0, k = 0; i < n; i++) { a[k++] = this.bid[i]; a[k++] = this.x[i]; a[k++] = this.y[i]; a[k++] = this.vx[i]; a[k++] = this.vy[i]; a[k++] = this.w[i]; a[k++] = this.age[i]; a[k++] = this.life[i]; a[k++] = this.flags[i]; a[k++] = this.form[i]; a[k++] = this.heat[i]; }
    M.forEach((q, i) => { m[i * 2] = q.a; m[i * 2 + 1] = q.t; }); W.forEach((q, i) => { m[M.length * 2 + i] = q.a; }); this.hist.push({ n, a, m }); if (this.hist.length > this.histMax) this.hist.shift();
  }
  _restore(f) {
    const a = f.a, M = this.movers; this.n = f.n; for (let i = 0, k = 0; i < f.n; i++) {
      this.bid[i] = a[k++]; this.x[i] = this.sx[i] = a[k++]; this.y[i] = this.sy[i] = a[k++]; this.vx[i] = a[k++]; this.vy[i] = a[k++]; this.w[i] = a[k++]; this.age[i] = a[k++]; this.life[i] = a[k++]; this.flags[i] = a[k++]; const form = a[k++], q = this.matter[form]; this.form[i] = form; this.heat[i] = a[k++];
      this.br[i] = q.r; this.im[i] = 1 / q.mass; this.be[i] = q.bounce; this.pull[i] = q.gravity; this.pace[i] = 1; this.port[i] = 0; this.made[i] = 9; this.fly[i] = this.curl[i] = this.ride[i] = this.sat[i] = this.slow[i] = this.slowMax[i] = this.nPin[i] = 0; this.peak[i] = this.y[i]; this.rot[i] = this.bid[i] * 2.4;
    }
    M.forEach((q, i) => { q.a = f.m[i * 2]; q.t = f.m[i * 2 + 1]; this._drive(q, 0); }); this.wm.forEach((q, i) => { q.a = f.m[M.length * 2 + i]; });
  }
  // Time runs back for `seconds`, `rate` times as fast as it ran: balls that were lost in them are on the board again, balls that were shot in them were
  // never shot (they go back to the tray). After that every ball is of the kind `form`, and `split` of each go on. Returns how long it takes (0: it cannot)
  rewind(seconds, { rate = 1.8, form, split = 1 } = {}) { if (!this.hist || this.rw) return 0; const left = Math.min(this.hist.length, Math.round(seconds * 60)); if (!left) return 0; const was = new Set(); for (let i = 0; i < this.n; i++) was.add(this.bid[i]); this.rw = { left, of: left, rate, acc: 0, form, split, was }; this.pending.length = 0; return left / 60 / rate; }
  _rewinding(dt) {
    const q = this.rw; q.acc += dt * 60 * q.rate; let f = null; while (q.acc >= 1 && q.left > 0 && this.hist.length) { q.acc--; q.left--; f = this.hist.pop(); } if (f) this._restore(f); if (q.left > 0 && this.hist.length) return;
    this.rw = null; const now = new Set(), n = this.n, L = this.L.launch; for (let i = 0; i < n; i++) now.add(this.bid[i]);
    for (const b of q.was) if (!now.has(b)) this.events.push({ t: 'sensor', id: 'return', x: L.x, y: L.y, end: true, ball: b, life: 0 }); // shot in those seconds and still on its way: it was never shot
    for (let i = 0; i < n; i++) {
      if (!q.was.has(this.bid[i])) this.bid[i] = this.nextId++; // it had ended: this is another life
      if (q.form !== undefined) { this.become(i, q.form); this.br[i] = this.matter[q.form].r; this.made[i] = 0; }
      for (let k = 1; k < q.split; k++) { const a = Math.random() * 6.283, j = this.spawn(this.x[i] + Math.cos(a) * 0.3, this.y[i] + Math.sin(a) * 0.3, this.vx[i] + Math.cos(a) * 26, this.vy[i] + Math.sin(a) * 26, this.w[i]); if (j < 0) break; this.flags[j] = this.flags[i]; this.age[j] = this.age[i]; if (q.form !== undefined) { this.become(j, q.form); this.br[j] = this.matter[q.form].r; } }
    }
    this.events.push({ t: 'rewound', n: this.n });
  }
  // balls that are to go, and bursts that are to come: done between the passes over the balls, never in the middle of one
  _reap() { const l = [...this.kill].sort((a, b) => b - a), B = this.booms; this.kill.clear(); this.booms = []; for (const i of l) if (i < this.n) this._remove(i); for (const b of B) this._burst(...b); }
  // two beams met: a spray of small things, half of them curling one way and half the other
  _burst(f, x, y, e, auto) {
    const n = auto ? f.sprayBig ?? f.spray : f.spray, a0 = Math.atan2(y - f.y, x - f.x), R = f.wall + 0.55; // they leave the dais outward, in a fan
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n - 0.5, at = a0 + u * n * 0.13, a = a0 + u * 2.3 + (Math.random() - 0.5) * 0.3, v = 70 + Math.random() * 80 + Math.min(60, e * 0.3), j = this.spawn(f.x + Math.cos(at) * R, f.y + Math.sin(at) * R, Math.cos(a) * v, Math.sin(a) * v + 25); if (j < 0) break; const to = f.to[k % f.to.length]; this.become(j, to); this.br[j] = this.matter[to].r; this.made[j] = 9; this.curl[j] = (k % 2 ? 1 : -1) * f.curl * (0.7 + Math.random() * 0.6); }
    this.events.push({ t: 'smash', id: f.id, x, y, e, n, auto: !!auto });
  }
  // a ball is put into the ring: dir 1 goes against the clock (it starts at the left), -1 with it (at the right)
  inject(id, dir) { const f = this.field(id), a = f.inA[dir > 0 ? 0 : 1], i = this.spawn(f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, -Math.sin(a) * dir * f.v0, Math.cos(a) * dir * f.v0); if (i >= 0) this.fly[i] = dir; return i; }
  // ---- the tree: a ball that touches it becomes a part of it, and the next one can land on that
  _root(i, c) {
    const G = this.grow, x = this.x[i], y = this.y[i]; if (this.kill.has(i) || this.fly[i] || this.nodes.length >= G.max || x < G.x0 || x > G.x1 || y < G.y0 || y > G.y1) return false;
    const k = this._node(x, y, this.br[i], c.node ?? -1); this.kill.add(i); this.events.push({ t: 'sensor', id: G.id, x, y, node: k, parent: c.node ?? -1, depth: this.nodes[k].depth, end: true, ...this.stats(i) }); return true;
  }
  _node(x, y, r, parent) { const o = CIRC({ e: 0.3, mu: 0.3, enabled: true, w: 0, a: 0, x, y, r, deco: true, plain: true, sticky: true, node: this.nodes.length }); this.circs.push(o); this._insert(this.gCirc, o, x, y, x, y, r + this.room); this.nodes.push({ x, y, r, parent, depth: parent < 0 ? 1 : this.nodes[parent].depth + 1, c: o }); return o.node; }
  _takeOut(o) { const i = this.circs.indexOf(o); if (i >= 0) this.circs.splice(i, 1); for (const cell of this.gCirc) { const k = cell.indexOf(o); if (k >= 0) cell.splice(k, 1); } }
  // a part of the tree lets go: it is a ball again (returns its index)
  release(k, vx = 0, vy = 0) { const q = this.nodes[k]; if (!q || q.gone) return -1; q.gone = true; this._takeOut(q.c); return this.spawn(q.x, q.y, vx, vy); }
  // all of it is gone at once (no balls come of it)
  fell() { for (const q of this.nodes) if (!q.gone) this._takeOut(q.c); this.nodes.length = 0; }
  // a part that grows out of part `parent` (-1: the seed) at angle a, if there is room for it (returns its number, or -1)
  graft(parent, a) { const G = this.grow, p = parent < 0 ? G.seed : this.nodes[parent], r = BALL_R, x = p.x + Math.cos(a) * (p.r + r), y = p.y + Math.sin(a) * (p.r + r); if (!p || p.gone || x < G.x0 || x > G.x1 || y < G.y0 || y > G.y1 || this.nodes.some(q => !q.gone && (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + r - 0.05) ** 2)) return -1; return this._node(x, y, r, parent); }
  hit(kind, x, y, speed, on, i) { if (this.hits.length < 80) this.hits.push({ kind, x, y, speed, on, size: i === undefined ? 1 : this.br[i] / BALL_R }); } // on: the nail or bumper that was struck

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
    const dx = x[i] - c.x, dy = y[i] - c.y, R = this.br[i] + c.r, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
    x[i] = c.x + nx * R; y[i] = c.y + ny * R;
    const vn = vx[i] * nx + vy[i] * ny;
    if (c.sticky && this.grow?.on && (vn < -E_REST ? Math.random() < this.grow.stick : this.slow[i] > 0.06) && this._root(i, c)) return; // the tree: what strikes it may stay, what comes to rest on it does
    if (vn < 0) {
      const e = vn > -E_REST ? 0 : c.e * this.be[i] * (0.93 + Math.random() * 0.14), jn = -(1 + e) * vn;
      vx[i] += jn * nx; vy[i] += jn * ny;
      this._friction(i, nx, ny, jn, c.mu);
      if (c.kick && vn < -25) { const out = vx[i] * nx + vy[i] * ny; if (out < c.kick) { vx[i] += (c.kick - out) * nx; vy[i] += (c.kick - out) * ny; } c.flash = 1; this.hit('pop', x[i], y[i], c.kick); if (c.tell) this.events.push({ t: 'sensor', id: c.id, x: x[i], y: y[i], ball: this.bid[i], life: this.life[i] }); return; } // spring bumper: throws the ball off
      if (c.bell && vn < -14) { c.w += (nx < 0 ? 1 : -1) * Math.min(7, -vn * 0.06); this.hit('bell', x[i], y[i], -vn); }
      // nails flex and are never perfectly round: a small scatter keeps trajectories chaotic
      if (vn < -E_REST) { const j = (Math.random() - 0.5) * 5; vx[i] += -ny * j; vy[i] += nx * j; }
      if (vn < -E_REST) this.nPin[i]++;
      if (c.spin) { c.w += (vx[i] * -ny + vy[i] * nx) * 0.05; if (c.w > 26) c.w = 26; else if (c.w < -26) c.w = -26; }
      if (vn < -35 && !c.bell) this.hit(c.deco ? 'bumper' : 'pin', x[i], y[i], -vn, c, i);
    }
  }
  _seg(i, s) {
    const { x, y, vx, vy } = this;
    const ex = s.ex, ey = s.ey;
    let t = ((x[i] - s.ax) * ex + (y[i] - s.ay) * ey) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s.ax + ex * t, py = s.ay + ey * t;
    const dx = x[i] - px, dy = y[i] - py, R = this.br[i] + s.r, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    const d = Math.sqrt(d2) || 1e-6; let nx = dx / d, ny = dy / d;
    if (d < 1e-5) { nx = -ey; ny = ex; const l = Math.hypot(nx, ny); nx /= l; ny /= l; }
    x[i] = px + nx * R; y[i] = py + ny * R;
    const vn = vx[i] * nx + vy[i] * ny;
    if (vn < 0) {
      const jn = -(1 + (vn > -E_REST ? 0 : s.e * this.be[i])) * vn;
      vx[i] += jn * nx; vy[i] += jn * ny;
      this._friction(i, nx, ny, jn, s.mu);
      if (vn < -50) this.hit('wall', x[i], y[i], -vn, undefined, i);
    } else if (vn < 30) this._friction(i, nx, ny, 0, s.mu); // resting / rolling contact
  }
  // ---------------------------------------------------------------- a bell that swings
  // It hangs from a pin and is a body of its own: what strikes it sets it swinging, and it pushes back. When it swings out past `toll` it rings, and a
  // ring of sound runs out over the board from its mouth: every ball it passes is pushed away, less the farther it has come. auto: it is rung without rest
  _swing(dt) {
    const b = this.swing; b.w += (-b.k * Math.sin(b.a) - b.damp * b.w + (b.auto && Math.abs(b.a) < b.toll * 1.3 ? b.drive * (b.w >= 0 ? 1 : -1) : 0)) * dt; b.a += b.w * dt;
    if (Math.abs(b.a) > b.max) { b.a = Math.sign(b.a) * b.max; if (b.a * b.w > 0) b.w *= -0.3; }
    b.cool -= dt; const side = b.a > b.toll ? 1 : b.a < -b.toll ? -1 : 0; if (side && side !== b.side && b.cool <= 0) { b.cool = 0.4; this._toll(b, Math.abs(b.w)); } b.side = side;
    if (!this.waves.length) return; const { x, y, vx, vy } = this;
    for (const w of this.waves) { const r0 = w.r; w.r += w.c * dt; for (let i = 0; i < this.n; i++) { if (this.fly[i] || w.hit.has(this.bid[i])) continue; const dx = x[i] - w.x, dy = y[i] - w.y, d = Math.hypot(dx, dy); if (d < r0 || d >= w.r) continue; w.hit.add(this.bid[i]); if (d < 0.5) continue; const k = w.kick * (1 - d / w.max); vx[i] += dx / d * k; vy[i] += dy / d * k; } }
    this.waves = this.waves.filter(w => w.r < w.max);
  }
  _toll(b, e) { const x = b.x + Math.sin(b.a) * b.len, y = b.y - Math.cos(b.a) * b.len; this.waves.push({ x, y, r: 0, c: b.c, kick: b.kick, max: b.reach, hit: new Set() }); this.events.push({ t: 'toll', id: b.id, x, y, e }); }
  // a pull at the rope: enough to make it ring
  ringBell(k = 1) { const b = this.swing; if (b) b.w += (b.a >= 0 ? 1 : -1) * k * Math.sqrt(b.k) * b.toll * 1.7; }
  _toller(i) {
    const b = this.swing, { x, y, vx, vy } = this, dx = x[i] - b.x, dy = y[i] - b.y, far = b.far + this.br[i]; if (dx * dx + dy * dy > far * far) return;
    const s = Math.sin(b.a), c = Math.cos(b.a), lx = dx * c + dy * s, ly = -dx * s + dy * c; // where the ball is, as the bell sees it
    for (const g of b.segs) {
      const ex = g.bx - g.ax, ey = g.by - g.ay; let t = ((lx - g.ax) * ex + (ly - g.ay) * ey) / (ex * ex + ey * ey); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = g.ax + ex * t, py = g.ay + ey * t, qx = lx - px, qy = ly - py, R = this.br[i] + g.r, d2 = qx * qx + qy * qy; if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1e-6, nlx = qx / d, nly = qy / d, nx = nlx * c - nly * s, ny = nlx * s + nly * c, cx = px * c - py * s, cy = px * s + py * c; // the normal and the point struck, as the board sees them
      x[i] = b.x + cx + nx * R; y[i] = b.y + cy + ny * R;
      const svx = -b.w * cy, svy = b.w * cx, vn = (vx[i] - svx) * nx + (vy[i] - svy) * ny; if (vn >= 0) continue;
      const rn = cx * ny - cy * nx, im = this.im[i], j = -(1 + b.e) * vn / (im + rn * rn / b.I); vx[i] += j * im * nx; vy[i] += j * im * ny; b.w -= j * rn / b.I; this._friction(i, nx, ny, j * im, 0.2, svx, svy); if (vn < -30) this.hit('wind', x[i], y[i], -vn);
    }
  }
  _wind(i, m) {
    const { x, y, vx, vy } = this;
    const dx = x[i] - m.x, dy = y[i] - m.y;
    if (dx * dx + dy * dy > (m.len + this.br[i] + 0.45) ** 2) return;
    for (let b = 0; b < m.blades; b++) {
      const a = m.a + b * 6.2831853 / m.blades, ex = Math.cos(a) * m.len, ey = Math.sin(a) * m.len;
      let t = (dx * ex + dy * ey) / (m.len * m.len); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = ex * t, cy = ey * t, qx = dx - cx, qy = dy - cy, R = this.br[i] + 0.22, d2 = qx * qx + qy * qy;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = qx / d, ny = qy / d;
      x[i] = m.x + cx + nx * R; y[i] = m.y + cy + ny * R;
      const svx = -m.w * cy, svy = m.w * cx;
      const vn = (vx[i] - svx) * nx + (vy[i] - svy) * ny;
      if (vn < 0) {
        const rn = cx * ny - cy * nx, inv = rn * rn / m.I;
        const im = this.im[i], j = -(1 + 0.5) * vn / (im + inv);
        vx[i] += j * im * nx; vy[i] += j * im * ny; m.w -= j * rn / m.I;
        this._friction(i, nx, ny, j * im, 0.25, svx, svy);
        if (vn < -30) this.hit('wind', x[i], y[i], -vn);
      }
    }
  }
}
