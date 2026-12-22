import { track } from './track.js';
import { Sim } from './physics.js';
import { audio } from './audio.js';

export const TIME_SCALE = 1.15; // board time vs real time: a touch quicker than the 400 cm/s² gravity alone gives
// the striker sends the ball up the rail already rolling, so no speed is lost to sliding
export function launchSpin(L, v) { const l = L.launch; let nx = -l.x, ny = (L.CY ?? 0) - l.y; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d; return (l.dirx * -ny + l.diry * nx) * v / 0.55; }
// Below PULL_MIN the pull is too weak: the ball climbs part of the lane, falls back and is returned to the tray.
// From PULL_MIN up, the old full power range applies (vmin just clears the lane).
export const PULL_MIN = 0.2;
export function launchSpeed(L, p) {
  const l = L.launch; if (p < PULL_MIN) return l.vfail * (0.4 + 0.6 * p / PULL_MIN);
  const q = (p - PULL_MIN) / (1 - PULL_MIN); return l.vtop ? Math.sqrt(l.vmin * l.vmin + (q * l.vtop) ** 2) : l.vmin + (l.vmax - l.vmin) * q;
}
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];

export class Player {
  constructor() { this.tray = 0; this.pourQ = 0; this.spent = 0; this.won = 0; this.shots = 0; this.pourRate = 0; }
  pour(n, rate = 170) { this.pourQ += n; this.pourRate = rate; }
  update(dt) {
    if (this.pourQ <= 0) return;
    const n = Math.min(this.pourQ, Math.max(1, Math.round(this.pourRate * dt)));
    this.tray += n; this.pourQ -= n;
  }
}

export class Game {
  constructor(model, mach, player, hooks = {}) {
    this.model = model; this.R = model.rules; this.mach = mach; this.player = player; this.hooks = hooks;
    this.layout = model.layout(); this.meta = this.layout.meta || {}; this.sim = new Sim(this.layout); this.uid = ++Game.uids;
    this.power = 0.35; this.charging = false; this.charge = 0; this.chDir = 1; this.acc = 0;
    this.mode = 'normal'; this.stLeft = 0; this.supportLeft = 0;
    this.holds = 0; this.spinning = false; this.big = null; this.forceHit = false;
    this.spins = 0; this.sinceHit = 0; this.hits = 0; this.lastPlan = null;
    this.wings = Object.keys(this.meta).filter(id => this.meta[id].wing); this.wingT = {};
    this.cardSet = [...new Set(Object.values(this.meta).map(m => m.card).filter(Boolean))]; this.got = new Set();
    this.lottery = ['lcd', 'drum', 'mech', 'clock'].includes(this.R.kind);
    this.amp = 0; this.sayT = 0; // amp = charge meter (machines with a "charge" gate)
    this.disp = mach.display; this.eventsOut = [];
    this._doors();
  }
  get lcd() { return this.disp; }
  get supportActive() { return this.mode === 'kakuhen' || this.supportLeft > 0; }
  get prob() { return this.mode === 'kakuhen' ? this.R.pHigh : this.R.p; }
  // how far into a reach the display is (0 none, 1 reach, 2 super reach): drives the cabinet lights
  reachLevel() { const s = this.disp?.state; return s && s.phase === 'spin' && s.plan.reach && s.t > s.plan.stopT[1] ? s.plan.reach : this.suspense > 0 ? 1 : 0; }
  toast(msg, kind) { this.hooks.toast?.(msg, kind); }
  // a line of the machine's story: on its screen if it has one, else as a caption
  line(key, fallback) { const l = this.model.story?.lines?.[key]; return l && l.length ? pick(l) : fallback; }
  say(key, fallback, t = 2.4) { const l = this.line(key, fallback); if (!l) return; this.sayT = 3; if (this.disp?.say) this.disp.say(l, t); else this.hooks.caption?.(l, t); }
  award(n, label) {
    if (n <= 0) return; track.note('award', { model: this.model.id, label, balls: n }); this.player.won += n; this.player.pour(n, Math.max(60, n * 2.2)); this.hooks.award?.(n, label);
  }
  // ---------------------------------------------------------------- doors
  _doors() { for (const id of this.wings) this.setWing(id, this.wingT[id] > 0); this.setAttacker(!!this.big && this.big.open); }
  setWing(id, open) {
    this.sim.setGroup(id + 'Lid', !open); this.sim.setGroup(id + 'Wings', open);
    const s = this.sim.sensor(id); if (s) s.active = open; this.mach.setWing(id, open);
  }
  setAttacker(open) {
    const s = this.sim; s.setGroup('attackerLid', !open); s.setGroup('attackerRamp', open);
    const se = s.sensor('attacker'); if (se) se.active = open; this.mach.setAttacker('attacker', open);
  }
  // open wing pockets (tulips, denchu) for t seconds; one that is already open just has its time topped up
  openWings(ids, t = this.R.wingOpen) {
    let any = false;
    for (const id of ids) { if (!this.meta[id]?.wing) continue; if (!(this.wingT[id] > 0)) { any = true; this.setWing(id, true); } this.wingT[id] = Math.max(this.wingT[id] || 0, t); }
    if (any) audio.door(true);
  }
  closeWing(id) { this.wingT[id] = 0; this.setWing(id, false); }
  // ---------------------------------------------------------------- shooting
  startCharge() { if (this.charging) return; this.charging = true; this.charge = 0; this.chDir = 1; this.power = 0; }
  release() { if (!this.charging) return; this.charging = false; this.power = this.charge; if (!this.shoot()) this.toast(this.player.tray < 1 ? 'Tray is empty: BUY balls (B)' : 'Board is full', 'info'); }
  shoot() {
    const p = this.player; if (p.tray < 1) return false;
    const l = this.layout.launch, v = launchSpeed(this.layout, this.power) * (1 + (Math.random() - 0.5) * 0.012);
    const r = this.sim.launch(l, v, launchSpin(this.layout, v)); if (r.i < 0) return false;
    if (r.fresh) { p.tray--; p.shots++; track.shot(this, this.sim.bid[r.i], this.power, v); } this.mach.kick = 1; audio.launch(); return true;
  }
  // ---------------------------------------------------------------- lottery / spins
  startSpin() {
    const R = this.R;
    if (this.spinning || this.big || this.holds <= 0 && !this._direct) return;
    if (!this._direct) this.holds--; this._direct = false;
    this.spinning = true; this.spins++; this.sinceHit++;
    // a full charge meter makes this one spin run at the fever odds
    const boosted = R.charge && this.amp >= R.charge.need; if (boosted) { this.amp = 0; this.mach.setMeter?.(0); }
    const hit = this.forceHit || Math.random() < (boosted ? R.pHigh : this.prob); this.forceHit = false;
    const kind = hit ? (Math.random() < R.kakuhenShare ? 'kakuhen' : 'normal') : null;
    track.note('spin', { model: this.model.id, spin: this.spins, sinceHit: this.sinceHit, hit, kind });
    let plan;
    if (R.kind === 'lcd' || R.kind === 'drum') {
      const fast = this.supportActive; let reach = 0;
      if (hit) reach = Math.random() < 0.7 ? 2 : 1; else if (Math.random() < (fast ? 0.1 : boosted ? 0.6 : 0.2)) reach = Math.random() < 0.25 ? 2 : 1;
      const a = (Math.random() * 8) | 0; let s;
      const pickSym = k => { // kakuhen = odd symbols (index even), normal = even symbols
        let v = (Math.random() * 8) | 0; if (k === 'kakuhen') v = v & ~1; else v = v | 1; return v;
      };
      if (hit) { const v = pickSym(kind); s = [v, v, v]; }
      else if (reach) s = [a, (a + 1 + ((Math.random() * 6) | 0)) % 8, a];
      else { const c = (a + 1 + ((Math.random() * 7) | 0)) % 8; s = [a, (Math.random() * 8) | 0, c]; }
      const dur = reach === 2 ? rand(15, 19) : reach === 1 ? rand(8, 11) : fast ? 1.6 : 4.2;
      plan = { hit, kind, reach, s, dur, stopT: fast && !reach ? [0.7, 1.1] : [1.1, 2.0], cuts: [(Math.random() * 3) | 0], boosted };
      if (reach) { plan.stopT = [1.2, 2.3]; }
    } else if (R.kind === 'clock') {
      // the clock hand is the lottery: it stops on 12 for a jackpot, on a "mini" hour for a small prize
      const H = R.hours ?? 12, mini = R.miniHours || []; let hour = 0;
      if (!hit) { hour = 1 + ((Math.random() * (H - 1)) | 0); if (mini.includes(hour) && Math.random() > (R.miniChance ?? 1)) hour = hour % (H - 1) + 1; }
      const near = !hit && (hour === 1 || hour === H - 1), slow = hit ? Math.random() < 0.8 : near && Math.random() < 0.6;
      plan = { hit, kind: 'normal', reach: slow ? 1 : 0, hour, hours: H, s: [hour], dur: slow ? rand(6.5, 8) : 3.4, stopT: [0, slow ? 2.6 : 3.4] };
    } else {
      let d = (Math.random() * 8) | 0, s = [d, d, d];
      if (!hit) s = [d, (d + 1 + ((Math.random() * 7) | 0)) % 8, (Math.random() * 8) | 0];
      plan = { hit, kind: 'normal', reach: 0, s, dur: 3.0, stopT: [1.2, 2.0] };
    }
    this.disp.startSpin(plan);
    this.lastPlan = plan; this.hooks.stats?.();
  }
  spinDone(plan) {
    const R = this.R;
    this.spinning = false; this.disp?.end?.();
    if (this.mode === 'kakuhen') { if (--this.stLeft <= 0) { this.mode = this.supportLeft > 0 ? 'support' : 'normal'; this.toast('Fever mode ended', 'info'); } }
    else if (this.supportLeft > 0) { if (--this.supportLeft <= 0) { this.mode = 'normal'; } }
    if (plan.hit) this.beginBig(plan.kind);
    else {
      audio.miss();
      if (R.kind === 'clock' && (R.miniHours || []).includes(plan.hour)) { this.openWings(R.miniOpens || this.wings, R.wingOpen); this.say('mini'); }
      else if (plan.reach) this.say('lose');
      if (this.holds > 0) this.startSpin();
    }
    this._modeSync(); this.hooks.stats?.();
  }
  _modeSync() { const d = this.disp; if (d) { d.mode = this.mode; d.holds = this.holds; } }
  // ---------------------------------------------------------------- big hit
  beginBig(kind) {
    const R = this.R; this.hits++; this.sinceHit = 0; this.suspense = 0;
    this.big = { kind, round: 0, count: 0, timer: 0, open: false, phase: 'intro', t: 2.8, total: 0 };
    for (const id of this.wings) this.closeWing(id);
    this.disp?.win?.(kind);
    audio.fanfare(); this.toast(this.line(kind === 'kakuhen' ? 'fever' : 'win', R.kind === 'lcd' ? (kind === 'kakuhen' ? 'FEVER!! 大当り' : 'BONUS 大当り') : 'JACKPOT! 大当り'), 'win'); this.hooks.hit?.(kind);
  }
  nextRound() {
    const b = this.big, R = this.R; b.round++;
    if (b.round > R.rounds) return this.endBig();
    b.count = 0; b.timer = 0; b.open = true; b.phase = 'open'; this.setAttacker(true); audio.door(true);
    this.disp?.round?.(b.round, R.rounds, 0, R.perRound, b.total);
    if (b.round === 1) this.say('round');
  }
  closeRound() {
    const b = this.big; b.open = false; b.phase = 'between'; b.t = 1.4; this.setAttacker(false); audio.door(false);
  }
  endBig() {
    const R = this.R, b = this.big; this.big = null; this.setAttacker(false);
    if (b.kind === 'kakuhen') { this.mode = 'kakuhen'; this.stLeft = R.st; this.supportLeft = R.st; this.toast(`FEVER MODE: ${R.st} spins at 1/${(1 / R.pHigh).toFixed(1)}`, 'info'); }
    else if (R.support) { this.mode = 'support'; this.supportLeft = R.support; this.toast(`Time saving: ${R.support} spins`, 'info'); }
    else this.mode = 'normal';
    if (this.cardSet.length) { this.got.clear(); for (const c of this.cardSet) this.mach.setLamp?.(c, false); } // the hand is dealt again
    this.disp?.end?.(); this._modeSync(); this.hooks.stats?.(); this.say('end');
    if (this.holds > 0) this.startSpin();
  }
  // a pocket marked with a card lights it on the strip; the full set is the jackpot
  collect(card) {
    if (this.big || this.got.has(card)) return;
    this.got.add(card); this.mach.setLamp?.(card, true); audio.coin();
    const left = this.cardSet.length - this.got.size;
    if (left <= 0) { this.say('flush'); this.beginBig('normal'); }
    else this.hooks.caption?.(left === 1 ? this.line('oneLeft', 'One card to go!') : `${card}  ·  ${left} to go`, 1.6);
  }
  // ---------------------------------------------------------------- events
  onSensor(e) {
    const R = this.R, id = e.id, m = this.meta[id] || {}, role = m.role, pay = m.pay || 0;
    this.disp?.poke?.(id, e); this.mach.poke?.(id, e);
    if (role === 'start') { // start pocket: pays, feeds the lottery, and may open tulips
      this.award(pay, id); audio.pocket(pay);
      if (this.lottery) this.addStart();
      if (m.opens) this.openWings(m.opens);
      if (m.card) this.collect(m.card);
      if (!this.lottery && this.sayT <= 0) this.say('start');
    } else if (role === 'denchu') { this.award(pay, id); audio.pocket(pay); this.addStart(); }
    else if (role === 'tulip') { // a tulip pays once, then the ball closes it
      this.award(pay, id); audio.pocket(pay); this.closeWing(id); audio.door(false);
      if (m.opens) this.openWings(m.opens);
      if (m.card) this.collect(m.card);
    } else if (role === 'side' || role === 'prize') { this.award(pay, id); audio.pocket(pay); if (m.opens) this.openWings(m.opens); if (m.card) this.collect(m.card); }
    else if (role === 'gate') { if (m.opens && (m.always || this.supportActive || Math.random() < (R.gateChance ?? 0.07))) this.openWings(m.opens); }
    else if (role === 'charge') { // charge gate: fills the meter; a full meter boosts the next spin
      if (R.charge && this.amp < R.charge.need) { this.amp++; this.mach.setMeter?.(this.amp / R.charge.need); audio.stop(); if (this.amp >= R.charge.need) { audio.reach(); this.say('charged', 'FULL CHARGE!'); } }
    } else if (role === 'attacker') {
      const b = this.big; if (!b || !b.open) return;
      b.count++; b.total += R.payRound; this.award(R.payRound, 'attacker'); audio.pocket(3);
      this.disp?.round?.(b.round, R.rounds, b.count, R.perRound, b.total);
      if (b.count >= R.perRound) this.closeRound();
    } else if (role === 'return') { this.player.pour(1, 50); }
    else if (role === 'stage' || role === 'warp') audio.pocket(1);
    else if (role === 'bowl') { this.suspense = e.delay; audio.reach(); this.say('bowl'); } // the ball is circling the bowl
    else if (role === 'bowlV') { this.suspense = 0; this.award(pay, id); if (!this.big) this.beginBig('normal'); }
    else if (role === 'bowlMiss') { this.suspense = 0; this.award(pay, id); audio.miss(); if (!this.big) { if (R.missOpens) this.openWings(R.missOpens); this.say('lose'); } }
  }
  addStart() {
    if (this.big || this.spinning) { if (this.holds < 4) this.holds++; this._modeSync(); }
    else { this._direct = true; this.startSpin(); }
  }
  // ---------------------------------------------------------------- frame
  update(dt) {
    dt = Math.min(dt, 0.05); const R = this.R, s = this.sim;
    // firing
    if (this.charging) { this.charge += this.chDir * dt * 0.75; if (this.charge >= 1) this.charge = 1; /* a full pull holds at the stop until released */ this.power = this.charge; }
    // timers
    for (const id of this.wings) if (this.wingT[id] > 0 && (this.wingT[id] -= dt) <= 0) { this.setWing(id, false); audio.door(false); }
    if (this.suspense > 0) this.suspense -= dt; if (this.sayT > 0) this.sayT -= dt;
    if (this.big) {
      const b = this.big; b.t -= dt;
      if (b.phase === 'intro' && b.t <= 0) this.nextRound();
      else if (b.phase === 'open') { b.timer += dt; if (b.timer > R.roundTime) this.closeRound(); }
      else if (b.phase === 'between' && b.t <= 0) this.nextRound();
    }
    // display (screen, drums, digit window, clock)
    const d = this.disp;
    if (d) {
      if (d.info) d.info.text = `SPIN ${this.sinceHit}   TOTAL ${this.spins}   HIT ${this.hits}`;
      d.update(dt, { stop: () => audio.stop(), reach: () => audio.reach(), cut: () => audio.reach(), tick: () => audio.spinTick(), done: (p) => this.spinDone(p || this.lastPlan) });
    }
    // physics
    this.acc += dt * TIME_SCALE; const h = 1 / 720; let n = 0;
    while (this.acc >= h && n < 44) { s.step(h); this.acc -= h; n++; }
    if (this.acc > h * 44) this.acc = 0;
    for (const e of s.events) { const w0 = this.player.won; if (e.t === 'sensor') this.onSensor(e); if (e.ball !== undefined) track.event(this, e, this.player.won - w0); }
    s.events.length = 0;
    for (const h2 of s.hits) audio.hit(h2.kind, h2.speed);
    s.hits.length = 0;
    this.player.update(dt);
    this._modeSync();
  }
  // snapshot of balls for rendering
  clearBalls() { this.sim.clear(); }
}
Game.uids = 0;
