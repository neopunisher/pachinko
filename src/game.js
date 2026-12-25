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
const pick = arr => arr[(Math.random() * arr.length) | 0], R0 = (R, kind) => R.kind === kind;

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
    this.power = 0.35; this.last = 0; this.charging = false; this.charge = 0; this.chDir = 1; this.acc = 0;
    this.mode = 'normal'; this.stLeft = 0; this.supportLeft = 0;
    this.holds = 0; this.spinning = false; this.big = null; this.forceHit = false;
    this.spins = 0; this.sinceHit = 0; this.hits = 0; this.lastPlan = null;
    this.wings = Object.keys(this.meta).filter(id => this.meta[id].wing); this.wingT = {};
    this.cardSet = [...new Set(Object.values(this.meta).map(m => m.card).filter(Boolean))]; this.got = new Set();
    this.lottery = ['lcd', 'drum', 'mech', 'clock'].includes(this.R.kind);
    this.bonus = 0; // balls won in jackpots, a part of player.won
    this.amp = 0; this.beats = {}; this.sayT = 0; this.suspense = 0; // amp = charge meter (machines with a "charge" gate or drums), beats = what each of them has added
    const part = t => this.layout.decor.find(d => d.type === t) || null;
    this.hane = part('hane'); this.flaps = 0; this.flapT = 0; this.flapOn = false; this.inside = 0; // wings: flaps still to come, balls in the centre piece
    this.card = R0(this.R, 'lineup') && part('holes'); this.filled = new Set(); this.lines = 0; this.misses = 0; this.clearT = 0; // table holes: the card being filled
    this.race = R0(this.R, 'derby') ? part('track').runners.map(() => 0) : null; // steps each runner has made
    // machines that no hall has: the black hole and how many balls circle it, its fill for a roll and the roll under way
    this.hole = this.sim.fields.find(f => f.kind === 'well') || null; if (this.hole) this.reach = { r: this.hole.r, drift: this.hole.drift }; this.orbiting = 0; this.song = R0(this.R, 'tune') ? { line: 0, pos: 0, rest: 0, step: 0, clock: 0, last: null } : null; /* the laser harp: how far the tune has come */ this.ice = R0(this.R, 'forge') ? part('ice').hp : 0; this.blow = 0; /* the forge: what is left of the ice, and how long the bellows still fan the fire */ this.tubes = R0(this.R, 'sizes') ? this.R.fill.map(() => 0) : null; this.swapT = this.R.swap ?? 0; this.flip = 1; /* the sorter: balls of each size in it, and which way round the two rings work now */ this.fillUp = 0; this.roll = null; this.beat = 0.6; this.wait = 0; // beat: seconds from one shot to the next, lately
    // the second series of them. Time that runs back: the kind of ball an echo is, how far the spring is wound, memories so far
    const K = this.R.kind, F = k => this.sim.fields.find(f => f.kind === k) || null; this.echo = K === 'rewind' ? Math.max(0, (this.layout.matter || []).findIndex(m => m.id === 'echo')) : 0; this.spring = 0; this.mem = 0; if (K === 'rewind') this.sim.remember(Math.max(this.R.back, this.R.loop ?? 0) + 0.5);
    this.lib = K === 'liberty' ? { mask: 0, sign: 0, crowd: 0, paper: Math.max(0, (this.layout.matter || []).findIndex(m => m.id === 'paper')) } : null; // the freedoms that are lit (bits), names on the petition, balls on the green, the kind of ball a printed sheet is
    this.ring = K === 'collide' ? F('ring') : null; this.lamps = 0; this.caught = 0; // the ring and how many of its lamps are lit · bounties brought in
    this.home = K === 'aura' ? F('home') : null; if (this.home) this.beacon = { x: this.home.x, y: this.home.y, need: this.home.need }; this.crest = 0; // where woken balls fly to, as the board has it · how many have come down the shaft
    this.crystal = K === 'grow' ? this.sim.grow : null; if (this.crystal) this.crystal.on = true; this.shards = null; // the crystal · what is left of it to fall, in a jackpot
    this.disp = mach.display; this.auto = 0; this.autoT = 0; // auto: pull of the repeat shooter, 0 = off
    mach.fresh?.(); this._doors();
  }
  // a 3D model that another game has used, or a new one: bring it to where this game stands
  attach(mach) {
    mach.fresh?.(); this.mach = mach; const d = this.disp = mach.display, b = this.big, R = this.R; this._doors(); this._modeSync();
    for (const c of this.got) mach.setLamp?.(c, true);
    if (R.charge) mach.setMeter?.(this.amp / R.charge.need);
    for (const id of this.filled) mach.signal?.('cell', { id, on: true });
    if (this.race) mach.signal?.('race', { at: [...this.race], of: R.laps });
    if (R.roll) mach.signal?.('fill', { n: this.fillUp, of: R.roll.need }); if (this.hole) mach.signal?.('orbit', { n: this.orbiting, of: R.need }); if (R.kind === 'forge') { mach.signal?.('melt', { k: this.ice / this._ice.hp }); mach.signal?.('blow', { on: this.blow > 0 }); } if (this.song) mach.signal?.('tune', { line: this.song.line, pos: this.song.pos, want: this.want, tune: R.tune }); if (this.tubes) { mach.signal?.('tubes', { at: [...this.tubes], of: R.fill }); mach.signal?.('rings', { on: !b, flip: this.flip }); }
    if (R.kind === 'rewind') { mach.signal?.('spring', { n: this.spring, of: R.wind }); mach.signal?.('memory', { n: this.mem, of: R.need }); } if (this.ring) mach.signal?.('lamps', { n: this.lamps, of: R.need }); if (R.kind === 'bounty') mach.signal?.('caught', { n: this.caught, of: R.need, next: this.bounty }); if (this.lib) { mach.signal?.('freedom', { mask: this.lib.mask }); mach.signal?.('petition', { n: this.lib.sign, of: R.petition }); mach.signal?.('assemble', { n: this.lib.crowd, of: R.assemble ?? 3 }); } if (this.home) mach.signal?.('crest', { n: this.crest, of: R.need });
    if (this.spinning) d?.startSpin(this.lastPlan); else if (b) b.round ? d?.round?.(b.round, R.rounds, b.count, this.per, b.total, b.open) : d?.win?.(b.kind);
  }
  // balls that fill the round that is on
  get per() { const a = this.R.acts; return a ? a[Math.min(a.length, Math.max(1, this.big?.round ?? 1)) - 1].perRound : this.R.perRound; }
  get lcd() { return this.disp; }
  get supportActive() { return this.mode === 'kakuhen' || this.supportLeft > 0; }
  get prob() { return this.mode === 'kakuhen' ? this.R.pHigh : this.R.p; }
  // how far into a reach the display is (0 none, 1 reach, 2 super reach): drives the cabinet lights
  reachLevel() { const s = this.disp?.state; return s && s.phase === 'spin' && s.plan.reach && s.t > s.plan.stopT[1] ? s.plan.reach : this.suspense > 0 || this.inside > 0 && !this.big ? 1 : 0; }
  // nothing left to happen: no ball on its way, no spin, no jackpot, no payout still pouring
  get idle() { return !this.sim.loose && !this.roll && !this.big && !this.spinning && !this.holds && !this.flaps && !this.flapOn && !(this.clearT > 0) && !(this.player.pourQ > 0) && !this.sim.rw && !this.shards; }
  // where the machine stands, for the panel in the corner: { badge, cls, stat }
  status() {
    const b = this.big, R = this.R, wins = `${this.hits} jackpot${this.hits === 1 ? '' : 's'}`;
    const stat = this.lottery ? `Spins since hit ${this.sinceHit} · total ${this.spins} · hits ${this.hits}` : this.card ? `${this.filled.size} holes filled · ${wins}` : this.race ? `${this.layout.decor.find(d => d.type === 'track').runners.map((r, i) => `${r.name ?? i + 1} ${Math.min(this.race[i], R.laps)}`).join(' · ')} · ${wins}` : this.cardSet.length ? `${this.got.size} of ${this.cardSet.length} cards · ${wins}` : `${this.player.shots} balls played · ${wins}`;
    if (b) return { badge: b.prize ? `JACKPOT · ${b.prize} BALLS` : `BONUS · ROUND ${Math.max(1, b.round)}/${R.rounds}`, cls: 'big', stat };
    if (this.roll) return { badge: 'UPSIDE DOWN', cls: 'kakuhen', stat }; if (R.kind === 'orbit') return { badge: `IN ORBIT ${this.orbiting}/${R.need}` + (R.roll ? ` · ROLL ${this.fillUp}/${R.roll.need}` : ''), cls: this.orbiting >= R.need - 1 ? 'support' : 'normal', stat };
    if (this.tubes) return { badge: this.tubes.map((n, i) => `${'SML'[i]} ${n}/${R.fill[i]}`).join(' · '), cls: R.fill.reduce((q, n, i) => q + n - this.tubes[i], 0) < 3 ? 'support' : 'normal', stat };
    if (R.kind === 'forge') return { badge: `ICE ${Math.ceil(this.ice / this._ice.hp * 100)}%` + (this.blow > 0 ? ' · FULL BLAST' : ''), cls: this.ice < this._ice.hp * 0.2 ? 'support' : 'normal', stat };
    if (R.kind === 'rewind') return this.sim.rw ? { badge: 'TIME RUNS BACK', cls: 'kakuhen', stat } : { badge: `SPRING ${this.spring}/${R.wind} · MEMORIES ${this.mem}/${R.need}`, cls: this.mem >= R.need - 2 ? 'support' : 'normal', stat };
    if (this.ring) return { badge: `METALS ${this.lamps}/${R.need}` + (this.ring.n ? ` · ${this.ring.n} IN THE RING` : ''), cls: this.lamps >= R.need - 1 || this.ring.n > 1 ? 'support' : 'normal', stat };
    if (this.lib) { const n = this.freedoms; return { badge: `FREEDOMS ${n}/5 · PETITION ${this.lib.sign}/${R.petition}`, cls: n >= 4 ? 'support' : 'normal', stat }; }
    if (R.kind === 'bounty') return { badge: `BOUNTIES ${this.caught}/${R.need} · NEXT PAYS ${this.bounty}`, cls: this.caught >= R.need - 1 ? 'support' : 'normal', stat };
    if (this.home) return { badge: `AWAKENED ${this.crest}/${R.need}` + (this.home.n ? ` · ${this.home.n} IN THE AIR` : ''), cls: this.crest >= R.need - 1 ? 'support' : 'normal', stat };
    if (this.crystal) return { badge: `CRYSTAL ${Math.round(this.height * 100)}% · ${this.sim.nodes.length} FROZEN`, cls: this.height > 0.8 ? 'support' : 'normal', stat };
    if (this.song) return { badge: `LINE ${this.song.line + 1}/${R.tune.length} · NOTE ${this.song.pos + 1}/${R.tune[this.song.line].length}`, cls: this.song.line === R.tune.length - 1 ? 'support' : 'normal', stat };
    if (this.mode === 'kakuhen') return { badge: `FEVER MODE · ${this.stLeft} left`, cls: 'kakuhen', stat };
    if (this.supportLeft > 0) return { badge: `TIME SAVING · ${this.supportLeft} left`, cls: 'support', stat };
    if (this.card) return { badge: `LINES ${this.lines} · MISSES ${this.misses}/${R.misses}`, cls: 'normal', stat };
    if (this.race) return { badge: `RACE TO ${R.laps}`, cls: 'normal', stat };
    return { badge: 'NORMAL', cls: 'normal', stat };
  }
  toast(msg, kind) { this.hooks.toast?.(msg, kind); }
  // something the board and the room round it should show: smoke, light, a shake (show/)
  cue(name, data = {}) { this.mach.signal?.(name, data); this.hooks.cue?.(name, data); }
  // a line of the machine's story: on its screen if it has one, else as a caption
  line(key, fallback) { const l = this.model.story?.lines?.[key]; return l && l.length ? pick(l) : fallback; }
  say(key, fallback, t = 2.4) { const l = this.line(key, fallback); if (!l) return; this.sayT = 3; if (this.disp?.say) this.disp.say(l, t); else this.hooks.caption?.(l, t); }
  award(n, label) {
    if (n <= 0) return; track.note('award', { model: this.model.id, label, balls: n }); this.player.won += n; if (label === 'attacker' || label === 'jackpot' || label === 'wings' && this.big) this.bonus += n; this.player.pour(n, Math.max(60, n * 2.2)); this.hooks.award?.(n, label, this.where);
  }
  // ---------------------------------------------------------------- doors
  _doors() { for (const id of this.wings) this.setWing(id, this.wingT[id] > 0); this.setAttacker(!!this.big && this.big.open); }
  setWing(id, open) {
    this.sim.setGroup(id + 'Lid', !open); this.sim.setGroup(id + 'Wings', open);
    const s = this.sim.sensor(id); if (s) s.active = open; this.mach.setWing(id, open);
  }
  setAttacker(open) {
    const s = this.sim; if (this.hole) { this.hole.r = open ? this.R.reach : this.reach.r; if (open) this.hole.drift = this.reach.drift * 9; this._holeOn(!this.roll && !(this.big && !open)); this.mach.setAttacker('attacker', open); return; } // the hole is the jackpot door: open, it reaches much further
    s.setGroup('attackerLid', !open); s.setGroup('attackerRamp', open); this._door(open);
    const se = s.sensor('attacker'); if (se) se.active = open; this.mach.setAttacker('attacker', open);
  }
  // open wing pockets (tulips, denchu) for t seconds; one that is already open just has its time topped up
  openWings(ids, t = this.R.wingOpen) {
    let any = false;
    for (const id of ids) { if (!this.meta[id]?.wing) continue; if (!(this.wingT[id] > 0)) { any = true; this.setWing(id, true); } this.wingT[id] = Math.max(this.wingT[id] || 0, t); }
    if (any) audio.door(true);
  }
  closeWing(id) { this.wingT[id] = 0; this.setWing(id, false); }
  // flapping wings of a "hane" centre piece: n more flaps; a few can wait their turn
  flap(n) { if (this.hane) this.flaps = Math.min(this.flaps + n, this.big ? 99 : 8); }
  _flapTo(on) { this.flapOn = on; for (const k of 'LR') this.sim.mover(this.hane.id + k).on = on; audio.door(on); }
  _flapping(dt) {
    if ((this.flapT -= dt) > 0) return; this.flapT = 0;
    if (this.flapOn) { this._flapTo(false); this.flapT = this.R.flapGap; }
    else if (this.flaps > 0) { this.flaps--; this._flapTo(true); this.flapT = this.R.flapOpen; }
  }
  // ---------------------------------------------------------------- shooting
  startCharge() { if (this.charging) return; this.charging = true; this.charge = 0; this.chDir = 1; this.power = 0; }
  cancelCharge() { this.charging = false; this.charge = this.power = 0; } // the window lost the keyboard or the pointer: let go without shooting
  // repeat shooter: keeps shooting at the last pull, 100 balls a minute like a real handle. Returns whether it is on
  toggleAuto() { if (!this.auto) this.power ||= 0.5; this.auto = this.auto ? 0 : this.power; this.autoT = 0; return !!this.auto; }
  release() { if (!this.charging) return; this.charging = false; this.power = this.charge; if (!this.shoot()) this.toast(this.player.tray < 1 ? 'Tray is empty: BUY balls (B)' : 'Board is full', 'info'); }
  shoot() {
    const p = this.player; if (p.tray < 1) return false; if (this.sim.rw) return true; // while time runs back the handle is held
    const l = this.layout.launch, v = launchSpeed(this.layout, this.power) * (1 + (Math.random() - 0.5) * (l.scatter ?? 0.012));
    const r = this.sim.launch(l, v, launchSpin(this.layout, v)); if (r.i < 0) return false;
    if (r.fresh) { p.tray--; p.shots++; this.beat += (Math.min(4, this.wait) - this.beat) * 0.3; this.wait = 0; this.hooks.shot?.(); track.shot(this, this.sim.bid[r.i], this.power, v); } this.last = this.power; this.mach.kick = 1; audio.launch(); return true;
  }
  // ---------------------------------------------------------------- lottery / spins
  startSpin() {
    const R = this.R;
    if (this.spinning || this.big || this.holds <= 0 && !this._direct) return;
    if (!this._direct) this.holds--; this._direct = false;
    this.spinning = true; this.spins++; this.sinceHit++;
    // a full charge meter makes this one spin run at the fever odds (in fever mode it keeps until later)
    const boosted = R.charge && this.amp >= R.charge.need && this.mode !== 'kakuhen'; if (boosted) { this.amp = 0; this.beats = {}; this.mach.setMeter?.(0); this.cue('charge', { k: 0 }); audio.thunder(); }
    const hit = this.forceHit || Math.random() < (boosted ? R.pHigh : this.prob); this.forceHit = false;
    const kind = hit ? (Math.random() < R.kakuhenShare ? 'kakuhen' : 'normal') : null;
    track.note('spin', { model: this.model.id, spin: this.spins, sinceHit: this.sinceHit, hit, kind });
    let plan;
    if (R.kind === 'lcd' || R.kind === 'drum') {
      const fast = this.supportActive; let reach = 0;
      const often = fast ? 0.1 : boosted ? 0.6 : 0.2, grand = Math.min(0.5, (boosted ? R.pHigh : this.prob) * 1.05 / often); // so many losers get a super reach that two in five super reaches win
      if (hit) reach = Math.random() < 0.7 ? 2 : 1; else if (Math.random() < often) reach = Math.random() < grand ? 2 : 1;
      const a = (Math.random() * 8) | 0; let s;
      const pickSym = k => { // kakuhen = odd symbols (index even), normal = even symbols
        let v = (Math.random() * 8) | 0; if (k === 'kakuhen') v = v & ~1; else v = v | 1; return v;
      };
      if (hit) { const v = pickSym(kind); s = [v, v, v]; }
      else if (reach) s = [a, (a + (reach === 2 ? pick([1, 7]) : 1 + ((Math.random() * 7) | 0))) % 8, a]; // two alike; a super reach misses by one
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
      const d = (Math.random() * 8) | 0, m = hit ? d : (Math.random() * 8) | 0, s = [d, m, hit ? d : m === d ? (d + 1 + ((Math.random() * 7) | 0)) % 8 : (Math.random() * 8) | 0]; // only the last wheel settles it
      plan = { hit, kind: 'normal', reach: 0, s, dur: 3.0, stopT: [1.2, 2.0] };
    }
    this.disp.startSpin(plan);
    this.lastPlan = plan; this.hooks.stats?.();
  }
  spinDone(plan) {
    const R = this.R; if (!this.spinning) return; // a jackpot from the board cut the spin short
    this.spinning = false; this.disp?.end?.();
    if (this.mode === 'kakuhen') { if (--this.stLeft <= 0) { this.mode = this.supportLeft > 0 ? 'support' : 'normal'; this.toast('Fever mode ended', 'info'); } }
    else if (this.supportLeft > 0) { if (--this.supportLeft <= 0) { this.mode = 'normal'; } }
    if (plan.hit) this.beginBig(plan.kind);
    else {
      audio.miss();
      if (R.kind === 'clock' && (R.miniHours || []).includes(plan.hour)) { this.openWings(R.miniOpens || this.wings, R.wingOpen); this.say('mini'); }
      else if (plan.reach) this.say('lose');
      this.pause = this.supportActive ? 0.3 : 0.6; // the result stands for a moment before the next held spin
    }
    this._modeSync(); this.hooks.stats?.();
  }
  _modeSync() { const d = this.disp; if (d) { d.mode = this.mode; d.holds = this.holds; } }
  // ---------------------------------------------------------------- big hit
  // `prize` balls are paid at once (rules.prize, a race, a full card); without one the attacker opens for its rounds
  beginBig(kind, prize = this.R.prize) {
    const R = this.R; this.hits++; this.sinceHit = 0; this.suspense = 0; this.flaps = 0; this.spinning = false;
    this.big = { kind, round: 0, count: 0, timer: 0, open: false, phase: prize ? 'prize' : 'intro', t: prize ? 3.6 : 2.8, total: prize || 0, prize };
    if (prize) this.award(prize, 'jackpot');
    for (const id of this.wings) this.closeWing(id); if (this.hole) this.nova();
    if (this.song) Object.assign(this.song, { step: 0, clock: 0, last: null }); if (this.tubes) this._rings(false);
    this.disp?.win?.(kind); this.cue('win', { kind, prize });
    audio.fanfare(); this.toast(this.line(kind === 'kakuhen' ? 'fever' : 'win', R.kind === 'lcd' ? (kind === 'kakuhen' ? 'FEVER!! 大当り' : 'BONUS 大当り') : 'JACKPOT! 大当り'), 'win'); this.hooks.hit?.(kind);
  }
  nextRound() {
    const b = this.big, R = this.R; b.round++;
    if (b.round > R.rounds) return this.endBig();
    b.count = 0; b.timer = 0; b.v = false; b.open = true; b.phase = 'open';
    if (this.hane) this.flap(R.flapRound); else { this.setAttacker(true); audio.door(true); } this.cue('round', { n: b.round, of: R.rounds }); if (R.acts) this._act(b.round - 1); if (this.crystal && b.round === 1) this._shatter();
    this.disp?.round?.(b.round, R.rounds, 0, this.per, b.total);
    if (b.round === 1) this.say('round');
  }
  closeRound() {
    const b = this.big; b.open = false; b.phase = 'between'; b.t = 1.4; if (this.R.kind === 'rewind' && b.round < this.R.rounds && this.R.loop) { const T = this.rewind(this.R.loop, this.R.split ?? 2, true); if (T) b.t = T + 0.05; } // the round runs back, and the door is open again as it ends
    if (this.hane) { this.flaps = 0; if (this.flapOn) { this._flapTo(false); this.flapT = this.R.flapGap; } } else { this.setAttacker(false); audio.door(false); this.disp?.round?.(b.round, this.R.rounds, b.count, this.per, b.total, false); }
  }
  // a ball in a V: the jackpot. On a winged machine a V during a round earns the next round
  hitV() {
    const b = this.big; if (!b) return this.beginBig('normal');
    if (this.hane && !b.v && b.round > 0 && (b.phase === 'open' || b.phase === 'between')) { b.v = true; audio.reach(); if (b.round < this.R.rounds) this.say('again', 'V! Another round'); }
  }
  // debug: the next spin wins, or on a machine without spins the jackpot starts now
  force() { if (this.lottery) this.forceHit = true; else if (this.R.kind === 'forge' && !this.big) this.melt(this.ice); /* the ice has to go, or the vault opens behind it */ else if (!this.big) this.beginBig('normal', this.race ? Math.max(...this.layout.decor.find(d => d.type === 'track').runners.map(r => r.prize)) : undefined); return this.lottery; }
  // table holes: a filled hole stays filled. Each finished line pays, enough lines are the jackpot, and `misses` lost balls end the card
  fill(id, m) {
    this.filled.add(id); this.mach.signal?.('cell', { id, on: true }); audio.stop();
    const { rows, cols } = this.card, at = (j, i) => this.filled.has(`${this.card.id}${j}_${i}`), all = f => f.every(([j, i]) => at(j, i)), N = [...Array(Math.max(rows, cols)).keys()], done = [];
    const row = N.slice(0, cols).map(i => [m.row, i]), col = N.slice(0, rows).map(j => [j, m.col]); for (const l of [row, col]) if (all(l)) done.push(l);
    if (rows === cols) { if (m.row === m.col) { const l = N.map(k => [k, k]); if (all(l)) done.push(l); } if (m.row + m.col === rows - 1) { const l = N.map(k => [k, rows - 1 - k]); if (all(l)) done.push(l); } }
    for (const l of done) {
      const pay = this.R.linePays[Math.min(this.lines, this.R.linePays.length - 1)]; this.lines++; this.award(pay, 'line'); audio.pocket(pay);
      this.mach.signal?.('line', { cells: l.map(([j, i]) => `${this.card.id}${j}_${i}`), n: this.lines });
      if (this.lines === this.R.jackpotLines) this.beginBig('normal'); else if (!this.big) this.say(`line${this.lines}`, this.lines === 1 ? 'A line!' : `${this.lines} lines!`);
    }
    if (this.filled.size === rows * cols) this.clearT = 1.6;
  }
  miss() { if (!this.card || this.clearT > 0) return; this.misses++; this.mach.signal?.('misses', { n: this.misses, of: this.R.misses }); if (this.misses >= this.R.misses) this.clearT = 0.9; }
  clearCard() {
    this.filled.clear(); this.lines = 0; this.misses = 0; for (const c of this.card.cells) this.sim.sensor(c.id).active = true;
    this.mach.signal?.('card', { clear: true }); audio.rattle(10, 0.5); this.say('card');
  }
  // race: a runner's pocket moves it on; the first over the line pays its own prize and the field goes back to the gate
  advance(k, n = 1) {
    if (this.big) return; const R = this.R, run = this.layout.decor.find(d => d.type === 'track').runners; this.race[k] += n; audio.stop(); this.mach.signal?.('race', { at: [...this.race], moved: k, of: R.laps });
    if (this.race[k] >= R.laps) { this.winner = k; this.beginBig('normal', run[k].prize); this.hooks.caption?.(`${run[k].name ?? 'No. ' + (k + 1)} wins! ${run[k].prize} balls`, 3.4); }
    else if (this.race[k] === R.laps - 1) { this.suspense = 1.6; this.say('homestretch', `${run[k].name ?? 'No. ' + (k + 1)} is one step from the line!`); }
  }
  endBig() {
    const R = this.R, b = this.big; this.big = null; this.setAttacker(false); this.hooks.bigEnd?.(b.total);
    if (b.kind === 'kakuhen') { this.mode = 'kakuhen'; this.stLeft = R.st; this.supportLeft = 0; this.toast(`FEVER MODE: ${R.st} spins at 1/${(1 / R.pHigh).toFixed(1)}`, 'info'); }
    else if (R.support) { this.mode = 'support'; this.supportLeft = R.support; this.toast(`Time saving: ${R.support} spins`, 'info'); }
    else this.mode = 'normal';
    if (this.cardSet.length) { this.got.clear(); for (const c of this.cardSet) this.mach.setLamp?.(c, false); } // the hand is dealt again
    if (this.race) { this.race.fill(0); this.mach.signal?.('race', { at: [...this.race], of: R.laps, reset: true }); }
    if (this.card && this.lines >= R.jackpotLines) this.clearT = 0.6; if (this.song) { this.song.rest = 0.5; this._sing(); audio.hush(); }
    this.disp?.end?.(); this._modeSync(); this.hooks.stats?.(); this.say('end'); this.cue('over', { total: b.total }); if (R.acts) this._act(-1); if (this.tubes) { this._rings(true); this._full(); } if (this.crystal) { this.shards = null; this.sim.fell(); this.crystal.on = true; this.cue('crystal', { clear: true }); }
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
  // ---------------------------------------------------------------- the black hole
  // enough balls circling it at once are the jackpot: it bursts and throws them off, then opens wide and takes all it can get for a while
  _orbits() {
    const f = this.hole, R = this.R, n = f.on && !this.big ? f.n : 0; if (!this.big) f.drift = this.reach.drift * Math.min(1.1, Math.max(0.12, (0.6 / Math.max(this.beat, this.wait * 0.7)) ** 1.5)); // whoever shoots slowly finds the balls in orbit for longer
    if (n === this.orbiting) return; const more = n > this.orbiting; this.orbiting = n; this.cue('orbit', { n, of: R.need, more }); if (more) { audio.orbit(n); if (n === R.need - 1) { this.suspense = 2.5; this.say('oneLeft', 'One more in orbit!'); } }
    if (n >= R.need) this.beginBig('normal');
  }
  _holeOn(on) { this.hole.on = on; this.sim.sensor(this.hole.id + 'Core').active = on; }
  nova() { const s = this.sim, f = this.hole; this._holeOn(false); for (let i = 0; i < s.n; i++) { const dx = s.x[i] - f.x, dy = s.y[i] - f.y, d = Math.hypot(dx, dy) || 1; if (d < this.reach.r + 6) { const v = 420 / (1 + d * 0.16); s.vx[i] = dx / d * v; s.vy[i] = dy / d * v + 60; } } this.orbiting = 0; s.quake(1.2, 1.4); audio.nova(); }
  // each ball it swallows fills it. Full, it turns the whole cabinet over: up is down for a while, and it spits balls out
  startRoll() { if (this.roll || this.big) return; this.fillUp = 0; this.roll = { t: 0, left: this.R.roll.balls, next: 0.2 }; this._holeOn(false); this.say('roll', 'HOLD ON TO SOMETHING'); this.cue('roll', { time: this.rollTime }); audio.roll(this.rollTime); }
  get rollTime() { const r = this.R.roll; return (r.turn ?? 2.8) * 2 + (r.hold ?? 4.5); }
  _rolling(dt) {
    const q = this.roll, r = this.R.roll, s = this.sim, turn = r.turn ?? 2.8, hold = r.hold ?? 4.5, ease = u => u * u * u * (u * (6 * u - 15) + 10); q.t += dt;
    const a = q.t < turn ? Math.PI * ease(q.t / turn) : q.t < turn + hold ? Math.PI : Math.PI * (1 + ease(Math.min(1, (q.t - turn - hold) / turn))); s.turnV = (a - s.turn) / (dt * TIME_SCALE);
    if (q.t > turn * 0.85 && q.left > 0 && (q.next -= dt) <= 0) { q.next = hold * 0.8 / r.balls; q.left--; const b = Math.random() * 6.283; if (s.spawn(this.hole.x + Math.cos(b), this.hole.y + Math.sin(b), Math.cos(b) * 90, Math.sin(b) * 90) >= 0) { this.cue('spit'); audio.stop(); } }
    if (q.t >= turn * 2 + hold) { s.turn = s.turnV = 0; this.roll = null; this._holeOn(!this.big); this.cue('upright'); this.say('upright'); }
  }
  // ---------------------------------------------------------------- the laser harp
  // One string at a time shines: a ball that breaks it plays the next note of the tune. A finished line pays, the whole tune is the jackpot,
  // and while that runs the balls play along: on every eighth note the string broken last sounds and pays. After a note the next string takes a moment (a part of the time from shot to shot) to light up
  get want() { const s = this.song; return this.big || s.rest > 0 ? -1 : this.R.tune[s.line][s.pos]; }
  _sing(more = {}) { const s = this.song; this.cue('tune', { line: s.line, pos: s.pos, want: this.want, tune: this.R.tune, ...more }); }
  note(k, e) {
    const R = this.R, b = this.big, s = this.song, at = { n: k, x: e.x, y: e.y };
    if (b) { if (b.open) s.last = at; return this.cue('note', { ...at, hit: false }); }
    const hit = k === this.want; audio.note(k, hit ? 1 : 0); this.cue('note', { ...at, hit }); if (!hit) return;
    s.rest = R.rest * Math.min(4, Math.max(0.6, this.beat)); s.pos++; const line = R.tune[s.line];
    if (s.pos < line.length) { if (s.line === R.tune.length - 1 && s.pos === line.length - 1) { this.suspense = 2.5; this.say('oneLeft', 'One more note!'); } return this._sing(); }
    s.line++; s.pos = 0; if (s.line >= R.tune.length) { s.line = 0; return this.beginBig('normal'); } this.award(R.linePay, 'line'); audio.pocket(R.linePay); this._sing({ done: true }); if (this.sayT <= 0) this.say('line', `Line ${s.line} of ${R.tune.length}`);
  }
  // the music of the jackpot, in eighth notes
  _dropping(dt) {
    const R = this.R, b = this.big, s = this.song; if (!b.round) return; if ((s.clock -= dt) > 0) return; const len = 30 / R.bpm; s.clock = Math.max(s.clock + len, 0); if (s.step % 8 === 0) audio.bar(s.step / 8, R.tune[s.step / 8 % R.tune.length], R.bpm, b.open); this.cue('beat', { step: s.step, of: 8 }); s.step++;
    if (b.open && s.last) { const at = s.last; s.last = null; b.count++; b.total += R.payRound; this.award(R.payRound, 'attacker'); audio.note(at.n, 0.5); this.cue('note', { ...at, hit: true }); if (b.count >= R.perRound) this.closeRound(); }
  }
  // ---------------------------------------------------------------- the forge
  // the fire heats the balls, and red-hot ones melt the ice off the vault. Gone, it is the jackpot: the vault stands open. Then it freezes over again
  get _ice() { return this.layout.decor.find(d => d.type === 'ice'); }
  melt(q, e = {}) { if (this.big || this.ice <= 0) return; this.ice = Math.max(0, this.ice - q); this.cue('melt', { k: this.ice / this._ice.hp, q, x: e.x, y: e.y }); audio.hiss(q); if (this.ice <= 0) { this.sim.setGroup(this._ice.id, false); this.sim.sensor(this._ice.id).active = false; this.beginBig('normal'); } else if (this.ice < this._ice.hp * 0.12 && this.sayT <= 0) { this.suspense = 2; this.say('oneLeft', 'The ice is nearly gone!'); } }
  // the vault freezes over as soon as no ball lies in the way
  _freeze() { const d = this._ice, s = this.sim; if (this.big || this.ice > 0) return; for (let i = 0; i < s.n; i++) if (Math.abs(s.x[i] - d.x) < d.w / 2 + 0.8 && Math.abs(s.y[i] - d.y) < d.h / 2 + 1.6) return; this.ice = d.hp; s.setGroup(d.id, true); s.sensor(d.id).active = true; this.cue('melt', { k: 1, freeze: true }); audio.freeze(); }
  _fan(on) { for (const f of this.sim.fields) if (f.kind === 'heat') f.rate = (f.rate0 ??= f.rate) * (on ? 2.6 : 1); this.cue('blow', { on }); }
  // ---------------------------------------------------------------- small, normal, giant
  // Two rings make balls a size smaller or bigger, and change places every `swap` seconds. The sorter drops each size into a tube of its own; when all
  // three are full it is the jackpot, and every ball shot then bursts into a swarm of small ones or swells to a giant. A ball is worth its size
  size(e) { const k = this.layout.sizes.indexOf(e.form ?? 0); return k < 0 ? 1 : k; }
  sort(e, id) {
    const R = this.R, T = this.tubes, k = this.size(e), b = this.big; if (b?.round) { // in a jackpot the slide is the door
      const pays = R.payRound * R.worth[k]; b.count++; b.total += pays; this.award(pays, 'attacker'); audio.bin(k, true); this.cue('tubes', { k, x: e.x, y: e.y, big: true }); this.disp?.round?.(b.round, R.rounds, b.count, this.per, b.total, b.open); if (b.open && b.count >= this.per) this.closeRound(); return;
    }
    const full = T[k] >= R.fill[k]; this.award(R.worth[k], id); audio.bin(k, full); if (!full) T[k]++; this.cue('tubes', { at: [...T], of: R.fill, k, full, x: e.x, y: e.y }); if (b) return;
    const left = R.fill.map((n, i) => n - T[i]); if (!full && left.reduce((a, b) => a + b) === 1) { this.suspense = 2; this.say('oneLeft', `One ${['small', 'normal', 'giant'][left.indexOf(1)]} ball to go!`); } this._full();
  }
  _full() { const T = this.tubes; if (this.big || !T.every((n, i) => n >= this.R.fill[i])) return; T.fill(0); this.cue('tubes', { at: [...T], of: this.R.fill, empty: true }); this.beginBig('normal'); }
  _rings(on) { for (const s of this.sim.sensors) if (s.by) s.active = on; this.cue('rings', { on, flip: this.flip }); }
  _swap() { this.swapT = this.R.swap; this.flip = -this.flip; for (const s of this.sim.sensors) if (s.by) s.by = -s.by; this.cue('rings', { on: true, flip: this.flip }); audio.swap(this.flip); }
  // what the nozzle at the end of the rail does to every shot in round k + 1 (below 0: nothing)
  _act(k) { const a = this.R.acts[k], q = this.sim.sensor('nozzle'); q.active = !!a; if (a) { q.to = this.layout.matter.findIndex(m => m.id === a.to); q.split = a.split ?? 1; this.say(a.to, a.split > 1 ? `Every shot is ${a.split} small ones!` : 'Giants!'); } this.cue('act', { n: k, to: a?.to, split: a?.split ?? 1 }); }
  // ---------------------------------------------------------------- time that runs back
  // Gates wind the spring. Wound up, time runs back for `back` seconds: what was lost in them is on the board again, what was shot in them is in the tray again,
  // and every ball is an echo, which pays `echo` times as much. An echo in a pocket is a memory, `need` memories are the jackpot. There every round but the last
  // ends by running back (loop seconds), and `split` balls come of each: what fell into the door falls into it again
  wind(e) { const R = this.R; if (this.big || this.sim.rw) return; this.spring++; audio.tick(this.spring / R.wind); this.cue('spring', { n: this.spring, of: R.wind, x: e.x, y: e.y }); if (this.spring >= R.wind) this.rewind(R.back); else if (this.spring === R.wind - 1 && this.sayT <= 0) this.say('wound', 'One more turn of the key'); }
  rewind(sec, split = 1, big = false) { const T = this.sim.rewind(sec, { form: this.echo, split, rate: this.R.rate ?? 1.8 }) / TIME_SCALE; if (!T) return 0; this.spring = 0; this.cue('rewind', { time: T, back: sec, split, big }); this.cue('spring', { n: 0, of: this.R.wind }); audio.rewind(T); if (!big) this.say('rewind', 'TIME RUNS BACK', T + 1); return T; }
  memory(e) { const R = this.R; this.mem++; audio.memory(this.mem); this.cue('memory', { n: this.mem, of: R.need, x: e.x, y: e.y }); if (this.mem >= R.need) { this.mem = 0; this.beginBig('normal'); this.cue('memory', { n: 0, of: R.need }); } else if (this.mem === R.need - 1) { this.suspense = 2.5; this.say('oneLeft', 'One more memory!'); } }
  // ---------------------------------------------------------------- the ring
  // Two balls that meet head-on in it are gone in a spray of gold, which pays and lights the next lamp; all lamps are the jackpot. While its door is open the
  // mouths of the ring stand wide, and every ball in it bursts by itself
  // ---------------------------------------------------------------- five freedoms
  // One of them is exercised: its lamp is lit, and there is no rule for putting one out. All five are the jackpot. 0 religion (a conscience gate),
  // 1 speech (the bell rings), 2 press (a ball is printed), 3 assembly (enough stand on the green), 4 petition (enough have signed)
  get freedoms() { let n = 0; for (let k = 0; k < 5; k++) n += this.lib.mask >> k & 1; return n; }
  free(i, e = {}) {
    const L = this.lib; if (this.big || L.mask >> i & 1) return; L.mask |= 1 << i; const n = this.freedoms; audio.freedom(n); this.cue('freedom', { i, mask: L.mask, n, x: e.x, y: e.y });
    if (n >= 5) { L.mask = 0; this.beginBig('normal'); } else { if (n === 4) this.suspense = 2.5; this.say(n === 4 ? 'oneLeft' : 'free' + i, ['Free exercise', 'Free speech', 'A free press', 'Peaceably assembled', 'Petition granted'][i]); }
  }
  toll(e) { audio.toll(e.e); this.cue('toll', e); if (this.big) return; if (this.R.payToll) this.award(this.R.payToll, 'bell'); this.free(1, e); }
  // a ball that is lost signs the petition. When enough have signed, the grievance is redressed: balls are given back
  signed() { const L = this.lib, R = this.R; if (this.big) return; L.sign++; if (L.sign < R.petition) return this.cue('petition', { n: L.sign, of: R.petition }); L.sign = 0; this.award(R.redress ?? 0, 'petition'); audio.redress(); this.cue('petition', { n: R.petition, of: R.petition, granted: true }); this.say('redress', 'Grievance redressed'); this.free(4); this.cue('petition', { n: 0, of: R.petition }); }
  smash(e) { const R = this.R; audio.smash(e.auto); this.sim.quake(e.auto ? 0.25 : 0.5, 0.5); if (this.big || e.auto) return this.cue('smash', { ...e, big: true }); this.lamps++; this.award(R.paySmash ?? 0, 'smash'); this.cue('smash', { ...e, lit: this.lamps, of: R.need }); this.cue('lamps', { n: this.lamps, of: R.need }); if (this.lamps >= R.need) { this.lamps = 0; this.beginBig('normal'); this.cue('lamps', { n: 0, of: R.need, won: true }); } else if (this.lamps === R.need - 1) { this.suspense = 2.5; this.say('oneLeft', 'One metal to go!'); } else if (this.sayT <= 0) this.say('smash'); }
  // what else the jackpot door moves, on machines of the second series
  _door(open) {
    const s = this.sim, R = this.R; if (this.ring) { s.setGroup(this.ring.id + 'Wings', open); this.ring.auto = open; }
    if (s.swing) s.swing.auto = open; // the bell is rung without rest
    if (R.kind === 'bounty') for (const f of s.fields) if (f.kind === 'mass') { if (f.lens) f.on = open; else f.k = open ? R.boost ?? 1 : 1; }
    if (this.home) { const a = s.sensor('attacker'), B = this.beacon; this.home.need = open ? R.wakeBig ?? 2 : B.need; this.home.x = open ? a.x : B.x; this.home.y = open ? a.y + (R.drop ?? 4.2) : B.y; }
    this.cue('door', { open });
  }
  // ---------------------------------------------------------------- bounties
  get bounty() { const l = this.R.bounties || [5]; return l[this.caught % l.length]; }
  // ---------------------------------------------------------------- the crystal
  // A ball that touches the crystal freezes to it. When it has grown up to the line it is the jackpot: it breaks, and all that froze falls into the open door
  get height() { const G = this.crystal; let top = G.seed.y; for (const q of this.sim.nodes) if (!q.gone && q.y > top) top = q.y; return Math.min(1, (top + 0.55 - G.seed.y) / (G.line - G.seed.y)); }
  _frozen(e) { const G = this.crystal, k = Math.min(1, (e.y + 0.55 - G.seed.y) / (G.line - G.seed.y)); this.cue('freeze', { x: e.x, y: e.y, node: e.node, parent: e.parent, depth: e.depth, k, graft: e.graft }); if (this.big) return; if (e.y + 0.55 >= G.line) this.beginBig('normal'); else if (k > 0.86 && this.sayT <= 0) { this.suspense = 2; this.say('oneLeft', 'The crystal is nearly there!'); } }
  // it grows by itself: a new part on one of the upper ones
  _sprout() { const s = this.sim, N = s.nodes.map((q, i) => i).filter(i => !s.nodes[i].gone).sort((a, b) => s.nodes[b].y - s.nodes[a].y), top = N.slice(0, Math.max(1, Math.ceil(N.length / 4))); for (let tries = 0; tries < 12; tries++) { const p = top.length ? top[(Math.random() * top.length) | 0] : -1, k = s.graft(p, (25 + Math.random() * 130) * Math.PI / 180); if (k >= 0) { const q = s.nodes[k]; audio.frost(q.depth); this._frozen({ x: q.x, y: q.y, node: k, parent: p, depth: q.depth, graft: true }); return true; } } return false; }
  _shatter() { const s = this.sim; this.crystal.on = false; this.shards = { list: s.nodes.map((q, i) => i).sort((a, b) => s.nodes[b].y - s.nodes[a].y), t: 0, n: s.nodes.length }; s.quake(1, 1.1); audio.shatter(); this.cue('shatter', { n: s.nodes.length, time: this.R.fall ?? 1.8 }); }
  _falling(dt) { const q = this.shards, s = this.sim, T = this.R.fall ?? 1.8; q.t += dt; const want = Math.min(q.n, Math.ceil(q.n * q.t / T)); while (q.n - q.list.length < want && q.list.length) { const k = q.list.shift(), o = s.nodes[k]; if (s.release(k, (Math.random() - 0.5) * 50, 10 + Math.random() * 30) >= 0) this.cue('shard', { x: o.x, y: o.y }); } if (!q.list.length) { this.shards = null; s.fell(); } }
  // what this machine alone can do, at once (debug)
  trick() { const R = this.R; if (this.lib) { this.sim.ringBell(1.2); const i = [0, 2, 3, 4].find(k => !(this.lib.mask >> k & 1)); if (i !== undefined) this.free(i); return true; } if (R.kind === 'rewind') return !!this.rewind(R.back); if (this.ring) { for (const d of [1, -1]) this.sim.inject(this.ring.id, d); return true; } if (R.kind === 'bounty') { this.onSensor({ t: 'sensor', id: this.sim.sensors.find(q => this.meta[q.id]?.role === 'bounty').id, x: 0, y: 0 }); return true; } if (this.home) { for (let i = 0; i < this.sim.n; i++) this.sim.nPin[i] = 99; return true; } if (this.crystal) { for (let k = 0; k < 14; k++) this._sprout(); return true; } if (this.tubes && !this.big) { this.tubes = [...R.fill]; this.tubes[2]--; this.cue('tubes', { at: [...this.tubes], of: R.fill }); return true; } if (R.roll) this.startRoll(); if (R.kind === 'forge' && !this.big) { this.cue('strike', { id: this.layout.decor.find(d => d.type === 'hammer')?.of }); this.melt(this.ice - 0.5); return true; } if (this.song && !this.big) { this.song.line = R.tune.length - 1; this.song.pos = R.tune[this.song.line].length - 1; this.song.rest = 0; this._sing(); } return !!(R.roll || this.song); }
  // ---------------------------------------------------------------- events
  onSensor(e) {
    const R = this.R, s = this.sim, id = e.id, m = this.meta[id] || {}, role = m.role, echo = this.echo > 0 && e.form === this.echo, pay = (m.pay || 0) * (echo ? R.echo ?? 2 : 1); this.where = e;
    if (echo && e.end && !this.big && pay > 0) this.memory(e);
    this.disp?.poke?.(id, e); this.mach.poke?.(id, e);
    if (role === 'start') { // start pocket: pays, feeds the lottery, and may open tulips
      this.award(pay, id); audio.pocket(pay);
      if (this.lottery) this.addStart();
      if (m.opens) this.openWings(m.opens);
      if (m.card) this.collect(m.card);
      if (m.flaps && !this.big) this.flap(m.flaps);
      if (m.runner !== undefined) this.advance(m.runner, m.steps);
      if (this.sayT <= 0) this.say('start');
    } else if (role === 'denchu') { this.award(pay, id); audio.pocket(pay); this.addStart(); }
    else if (role === 'tulip') { // a tulip pays once, then the ball closes it
      this.award(pay, id); audio.pocket(pay); this.closeWing(id); audio.door(false);
      if (m.opens) this.openWings(m.opens);
      if (m.card) this.collect(m.card);
    } else if (role === 'side' || role === 'prize') { this.award(pay, id); audio.pocket(pay); if (m.opens) this.openWings(m.opens); if (m.card) this.collect(m.card); if (m.flaps && !this.big) this.flap(m.flaps); if (m.runner !== undefined) this.advance(m.runner, m.steps); }
    else if (role === 'jackpot') { this.award(pay, id); audio.pocket(pay); this.hitV(); }
    else if (role === 'catch') { // the wings scooped one in
      const b = this.big; this.inside++; if (b && b.round > 0) { b.total += R.payRound; b.count++; this.award(R.payRound, 'wings'); audio.pocket(3); if (b.phase === 'open' && b.count >= R.perRound) this.closeRound(); }
      else { this.award(R.payCatch, 'wings'); audio.pocket(R.payCatch); audio.reach(); this.say('catch'); }
    } else if (role === 'vzone') { this.inside = Math.max(0, this.inside - 1); this.award(pay, id); this.hitV(); }
    else if (role === 'lose') { this.inside = Math.max(0, this.inside - 1); this.award(pay, id); audio.miss(); if (!this.big && !this.inside) this.say('lose'); }
    else if (role === 'cell') { this.award(pay, id); this.fill(id, m); }
    else if (role === 'cannon') { this.suspense = e.delay + 0.9; audio.reach(); this.say('load'); }
    else if (role === 'lift') { audio.stop(); if (this.sayT <= 0) this.say('lift'); }
    else if (role === 'points') { audio.stop(); this.mach.signal?.('points', { of: m.of, side: m.side }); }
    else if (role === 'magnet') audio.stop();
    else if (role === 'gate') {
      if (pay) { this.award(pay, id); audio.pocket(pay); } if (m.card) this.collect(m.card);
      if (m.opens && (m.always || this.supportActive && !this.big || Math.random() < (R.gateChance ?? 0.07))) this.openWings(m.opens);
    }
    else if (role === 'charge') { // charge gate or drum: fills the meter; a full meter boosts the next spin. With `each`, no drum can add more than that
      const C = R.charge, n = C ? this.beats[id] = (this.beats[id] ?? 0) + 1 : 0; if (C && this.amp < C.need && !(n > C.each)) { this.amp++; this.mach.setMeter?.(this.amp / C.need); this.cue('charge', { id, k: C.each ? n / C.each : this.amp / C.need }); audio.stop(); if (this.amp >= C.need) { audio.reach(); this.say('charged', 'FULL CHARGE!'); } }
    } else if (role === 'attacker' || role === 'core' && this.big?.round) {
      const b = this.big; if (!b) return; if (role === 'core') this.cue('swallow', e);
      const pays = R.payRound * (R.kind === 'forge' && e.heat > 0.25 ? 2 : 1); b.count++; b.total += pays; this.award(pays, 'attacker'); audio.pocket(3); // a ball that got in as the door fell is paid too
      this.disp?.round?.(b.round, R.rounds, b.count, this.per, b.total, b.open);
      if (b.open && b.count >= this.per) this.closeRound();
    } else if (role === 'return') { this.player.pour(1, 50); }
    else if (role === 'core') { this.award(pay, id); audio.swallow(); this.cue('swallow', e); if (R.roll && !this.big) { this.fillUp = Math.min(R.roll.need, this.fillUp + 1); this.cue('fill', { n: this.fillUp, of: R.roll.need }); if (this.fillUp >= R.roll.need) this.startRoll(); } }
    else if (role === 'string') this.note(m.n, e);
    else if (role === 'ice') this.melt(e.heat, e);
    else if (role === 'bellows') { this.blow = R.blow * Math.min(4, Math.max(0.6, this.beat)); this._fan(true); audio.whoosh(); if (this.sayT <= 0) this.say('blow'); }
    else if (role === 'anvil') { // a red-hot ball on the anvil: the hammer falls, everything shakes, the ice cracks
      const hot = e.heat > 0.25; this.award(hot ? pay * 3 : pay, id); audio.pocket(pay); if (hot) { this.cue('strike', { id, x: e.x, y: e.y }); audio.hammer(); s.quake(0.8, 0.7); this.melt(R.crack, e); if (this.sayT <= 0) this.say('strike'); }
    }
    else if (role === 'bin') this.sort(e, id);
    else if (role === 'change') { const M = this.layout.matter, up = M[e.form].r > M[e.was].r; if (id === 'nozzle') audio.burst(up); else if (M[e.form].gravity < 0) audio.blub(); else audio.resize(up); this.cue('size', { id, up, form: e.form, x: e.x, y: e.y }); }
    else if (role === 'pop') { audio.pop(); this.cue('pop', e); }
    else if (role === 'portal') { this.award(pay, id); audio.portal(); this.cue('portal', e); }
    else if (role === 'stage' || role === 'warp') audio.pocket(1);
    else if (role === 'bowl') { this.suspense = e.delay; audio.reach(); this.say('bowl'); } // the ball is circling the bowl
    else if (role === 'bowlV') { // the V in a jackpot counts as one more ball in the door
      const b = this.big; this.suspense = 0; this.award(pay, id); if (!b) this.beginBig('normal'); else { b.total += R.payRound; this.award(R.payRound, 'attacker'); audio.pocket(3); this.say('again', 'V again!'); }
    }
    else if (role === 'wind') this.wind(e);
    else if (role === 'inject') { this.award(pay, id); if (s.inject(m.of, m.dir) >= 0) { audio.pipe(m.dir); this.cue('inject', { id, dir: m.dir, x: e.x, y: e.y, n: this.ring.n + 1 }); if (this.ring.n === 0 && !this.big && this.sayT <= 0) this.say('inject'); } }
    else if (role === 'ringOut') { audio.stop(); this.cue('ringOut', e); }
    else if (role === 'bounty') { // a ball in a ship's hold: the bounty on the board is paid, and the next one goes up
      const n = this.bounty; this.award(n, id); audio.caught(this.caught); this.caught++; this.cue('caught', { id, n: this.caught, of: R.need, pay: n, next: this.bounty, x: e.x, y: e.y }); if (this.big) return;
      if (this.caught >= R.need) { this.caught = 0; this.beginBig('normal'); } else { if (this.caught === R.need - 1) this.suspense = 2; this.say(this.caught === R.need - 1 ? 'oneLeft' : 'caught', `Caught! ${n} balls`); }
    }
    else if (role === 'wake') { audio.wake(); this.cue('wake', e); if (!this.big && this.sayT <= 0) this.say('wake'); }
    else if (role === 'land') this.cue('land', e);
    else if (role === 'crest') { // a woken ball has come down the shaft
      this.award(pay, id); audio.crest(this.crest); if (this.big) return; this.crest++; this.cue('crest', { n: this.crest, of: R.need, x: e.x, y: e.y });
      if (this.crest >= R.need) { this.crest = 0; this.beginBig('normal'); } else if (this.crest === R.need - 1) { this.suspense = 2.5; this.say('oneLeft', 'One more awakening!'); }
    }
    else if (role === 'freeze') { this.award(pay, id); audio.frost(e.depth ?? 1); this._frozen(e); }
    else if (role === 'chill') { if (pay) this.award(pay, id); if (this.big) return; audio.whoosh(); this.cue('chill', e); for (let k = 0; k < (R.sprout ?? 1); k++) this._sprout(); if (this.sayT <= 0) this.say('chill'); }
    else if (role === 'conscience') { if (pay) { this.award(pay, id); audio.pocket(pay); } else audio.stop(); this.free(0, e); }
    else if (role === 'press') { // the ball is printed: its copies come out below as sheets
      this.award(pay, id); audio.press(); const L = this.lib, n = R.copies ?? 2, s = this.sim; for (let k = 0; k < n; k++) { const u = n > 1 ? k / (n - 1) * 2 - 1 : 0, j = s.spawn(m.ox + u * 0.7, m.oy, u * 16 + (Math.random() - 0.5) * 6, -8, 0); if (j >= 0 && L.paper) { s.become(j, L.paper); s.br[j] = s.matter[L.paper].r; } }
      this.cue('press', { x: m.ox, y: m.oy, n }); this.free(2, e);
    }
    else if (role === 'assemble') { // one more on the green. When enough stand there they go on together
      const L = this.lib, of = R.assemble ?? 3; L.crowd++; if (L.crowd < of) { audio.stop(); this.cue('assemble', { n: L.crowd, of, x: e.x, y: e.y }); if (!this.big && this.sayT <= 0) this.say('gather', `${of - L.crowd} more to assemble`); return; }
      L.crowd = 0; this.award(R.payAssemble ?? 3, id); audio.assemble(); for (let k = 0; k < of; k++) { const u = k - (of - 1) / 2; this.sim.spawn(m.ox + u * 1.2, m.oy, u * 5, -6, 0); } this.cue('assemble', { n: 0, of, go: true, x: m.ox, y: m.oy }); this.free(3, e);
    }
    else if (role === 'bowlMiss') { this.suspense = 0; this.award(pay, id); audio.miss(); if (!this.big) { if (R.missOpens) this.openWings(R.missOpens); this.say('lose'); } }
  }
  addStart() {
    if (this.big || this.spinning || this.pause > 0) { if (this.holds < 4) this.holds++; this._modeSync(); }
    else { this._direct = true; this.startSpin(); }
  }
  // ---------------------------------------------------------------- frame
  update(dt) {
    dt = Math.min(dt, 0.05); const R = this.R, s = this.sim;
    if (this.pause > 0 && (this.pause -= dt) <= 0) this.startSpin();
    // firing
    if (this.charging) { this.charge += this.chDir * dt * (this.layout.launch.rate ?? 0.75); if (this.charge >= 1) this.charge = 1; /* a full pull holds at the stop until released */ this.power = this.charge; if (this.auto) this.auto = Math.max(0.02, this.charge); }
    else if (this.auto && (this.autoT -= dt) <= 0) { this.autoT += 0.6; if (this.autoT < 0) this.autoT = 0; this.power = this.auto; if (this.player.tray < 1 && !(this.player.pourQ > 0)) { this.auto = 0; this.toast('Tray is empty: auto-shoot off', 'info'); } else this.shoot(); }
    // timers
    for (const id of this.wings) if (this.wingT[id] > 0 && (this.wingT[id] -= dt) <= 0) { this.setWing(id, false); audio.door(false); }
    if (this.blow > 0 && (this.blow -= dt) <= 0) this._fan(false); if (R.kind === 'forge') this._freeze(); if (this.tubes && R.swap && !this.big && (this.swapT -= dt) <= 0) this._swap(); if (this.song?.rest > 0 && !this.big && (this.song.rest -= dt) <= 0) this._sing(); this.wait += dt; if (this.roll) this._rolling(dt); else if (this.hole) this._orbits();
    if (this.suspense > 0) this.suspense -= dt; if (this.sayT > 0) this.sayT -= dt; if (this.hane) this._flapping(dt);
    if (this.ring) this.ring.hold = R.hold * Math.min(3, Math.max(1, this.beat / 0.6)); if (this.shards) this._falling(dt); // (whoever shoots slowly finds the ball in the ring for longer)
    if (this.clearT > 0 && !this.big && (this.clearT -= dt) <= 0) this.clearCard();
    if (this.big) {
      const b = this.big; b.t -= dt; if (this.song) this._dropping(dt);
      if (b.phase === 'intro' && b.t <= 0) this.nextRound();
      else if (b.phase === 'prize' && b.t <= 0) this.endBig();
      else if (b.phase === 'open') { b.timer += dt; if (this.hane ? !this.flaps && !this.flapOn : b.timer > R.roundTime * Math.min(3, Math.max(1, this.beat / 0.6))) this.closeRound(); } /* the clock of a round goes by how fast the player shoots: a slow hand gets as many balls in as a quick one */
      else if (b.phase === 'between' && b.t <= 0) {
        if (!this.hane) this.nextRound();
        else if (this.inside <= 0 || b.t < -5) { this.inside = 0; b.v ? this.nextRound() : this.endBig(); } // wait for the balls still on the wheel
      }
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
    for (const e of s.events) { const w0 = this.player.won, b0 = this.bonus; if (e.t === 'sensor') this.onSensor(e); else if (e.t === 'out') { this.miss(); if (this.lib) this.signed(); } else if (e.t === 'toll') this.toll(e); else if (e.t === 'smash') this.smash(e); else if (e.t === 'rewound') { this.cue('rewound', { n: e.n }); audio.land?.(2); } else if (e.t === 'fire') { audio.cannon(); this.mach.poke?.(e.id, e); this.say('fire'); } else if (e.t === 'knock') { audio.knock(e.speed); this.mach.poke?.(e.id, e); if (e.speed > 1.3 && this.sayT <= 0 && this.meta[e.id + 'In']?.role === 'tipIn') { this.suspense = 1.6; this.say('tip'); } } if (e.ball !== undefined) track.event(this, e, this.player.won - w0, this.bonus - b0); }
    s.events.length = 0;
    for (const h2 of s.hits) { audio.hit(h2.kind, h2.speed, h2.x, h2.size); if (h2.kind === 'pin') this.mach.nail?.(h2.on, h2.x, h2.y, h2.speed); }
    s.hits.length = 0;
    this.player.update(dt);
    this._modeSync();
  }
  // the player leaves: hand back every ball still on the board or inside a part, and shut everything
  clearBalls() { const n = this.sim.n + this.sim.pending.length; this.sim.clear(); if (this.shards) { this.shards = null; this.sim.fell(); } this.sim.turn = this.sim.turnV = 0; if (this.roll) { this.roll = null; this._holeOn(!this.big); } this.inside = 0; this.suspense = 0; track.refund(this); this.mach.empty?.(); return n; }
}
Game.uids = 0;
// one frame of a machine: its rules, its moving parts, its lamps (the caller draws its screen)
export function play(game, dt) {
  const m = game.mach, d = m.display, fx = m.fx; m.pull = game.last; fx.win = game.big ? 1 : 0; fx.fever = game.mode === 'kakuhen' ? 1 : 0; fx.reach = game.reachLevel();
  game.update(dt); d?.track?.(game.sim, d.decor); m.update(dt, game.sim, game.charging ? game.charge : game.auto || game.power, game.charging || !!game.auto);
}
