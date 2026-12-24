// node tools/play.mjs <id> [balls] [power|a-b] [seeds]
// Plays a machine headless with its full rules (lottery, tulips opening, cards, bowl, jackpot rounds) and reports
// the payback rate, how many jackpots came and where balls went. tune.mjs is the static version (doors shut).
import { machine } from './load.mjs';
import { Game, Player } from '../src/game.js';

// display stand-in: a spin simply takes its planned time
export class Disp {
  constructor() { this.state = { phase: 'idle' }; this.info = {}; }
  startSpin(plan) { this.state = { phase: 'spin', plan, t: 0 }; }
  update(dt, ev) { const s = this.state; if (s.phase === 'spin' && (s.t += dt) >= s.plan.dur) { this.state = { phase: 'idle' }; ev.done(s.plan); } }
  win() {} round() {} end() {} say() {} poke() {} draw() {}
}
export function play(model, balls, pw, opt = {}) {
  const mach = { display: new Disp(), setWing() {}, setAttacker() {}, setLamp() {}, setMeter() {}, poke() {}, kick: 0 };
  const player = new Player(); player.tray = opt.tray ?? balls; // opt.tray: start with this many and stop when they run out
  const st = { hits: 0, fever: 0, ends: {}, paid: {}, t: 0 }, // paid: balls won per pocket; everything a jackpot pays is under "jackpot"
    g = new Game(model, mach, player, { hit: k => { st.hits++; if (k === 'kakuhen') st.fever++; } });
  if (opt.nudge === false) g.sim.nudge = false; const sens = g.onSensor.bind(g); g.onSensor = e => { st.ends[e.id] = (st.ends[e.id] || 0) + 1; sens(e); };
  const award = g.award.bind(g); g.award = (n, label) => { const k = label === 'attacker' || label === 'jackpot' || label === 'wings' && g.big ? 'jackpot' : label; st.paid[k] = (st.paid[k] || 0) + n; award(n, label); };
  const dt = 1 / 60; let next = 0, idle = 0;
  while (true) {
    if (player.shots < balls && st.t >= next) { const w = opt.right && (g.big || g.supportActive) ? [opt.right] : pw; g.power = w[0] + Math.random() * ((w[1] ?? w[0]) - w[0]); g.shoot(); // opt.right: the pull for jackpots and fever, when the machine says SHOOT RIGHT
      next = st.t + (opt.gap ?? 0.6); }
    g.update(dt); st.t += dt;
    idle = player.shots >= balls && g.idle ? idle + dt : 0; if (idle > 3) break;
    if (opt.tray && player.tray < 1 && g.idle) { st.broke = true; break; }
    if (st.t > balls * 3 + 600) { st.timeout = true; break; }
  }
  st.shots = player.shots; st.tray = player.tray + player.pourQ; st.won = player.won + (st.ends.return || 0); st.spins = g.spins; st.stuck = g.sim.loose; st.held = g.sim.n - g.sim.loose; // held: lying in a trough or cup, where they belong
  return st;
}
if (process.argv[1].endsWith('play.mjs')) {
  const id = process.argv[2], N = +(process.argv[3] || 3000), PW = (process.argv[4] || '0.45-0.75').split('-').map(Number), RUNS = +(process.argv[5] || 3);
  const M = machine(id, 'node tools/play.mjs <id> [balls] [power|a-b] [seeds]');
  let shots = 0, won = 0, hits = 0, fever = 0, spins = 0, t = 0; const ends = {};
  for (let r = 0; r < RUNS; r++) { const s = play(M, N, PW); shots += s.shots; won += s.won; hits += s.hits; fever += s.fever; spins += s.spins; t += s.t; for (const k in s.ends) ends[k] = (ends[k] || 0) + s.ends[k]; if (s.timeout) console.log('  run', r, 'timed out with', s.stuck, 'balls on the board'); }
  const pct = Object.entries(ends).sort().map(([a, b]) => `${a} ${(b / shots * 100).toFixed(1)}%`).join('  ');
  console.log(`${id}: ${shots} balls at power ${PW.join('–')} · payback ${(won / shots * 100).toFixed(0)}% · jackpots ${hits}${fever ? ` (${fever} fever)` : ''} = 1 per ${hits ? Math.round(shots / hits) : '∞'} balls · spins ${spins} · ${(t / 60).toFixed(0)} min of play`);
  console.log('  ' + pct);
}
