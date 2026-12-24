import { Sim } from './src/physics.js';
import { machine } from './tools/load.mjs';
import { launchSpin } from './src/game.js';
// node sweep.mjs <model> <v0> <v1> <step> : raw launch-speed sweep (calibrates launch.vmin / vtop)
const [id, a, b, st] = [process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5]];
const USE = 'node sweep.mjs <model> <v0> <v1> <step>', L = machine(id, USE).layout(), N = 150; if (!(st > 0) || !(b >= a)) { console.error('usage: ' + USE + '   (for example 250 400 10)'); process.exit(1); }
for (let v = a; v <= b; v += st) {
  const sim = new Sim(L), lc = L.launch, s = {}; let t = 0, shots = 0, next = 0; const dt = 1 / 720;
  while (shots < N || sim.n > 0 || sim.pending.length) {
    if (shots < N && t > next) { next = t + 0.3; if (sim.launch(lc, v, launchSpin(L, v)).fresh) shots++; }
    sim.step(dt); t += dt;
    for (const e of sim.events) if (e.t === 'out' || e.t === 'sensor') { const k = e.t === 'out' ? 'out' : e.id; s[k] = (s[k] || 0) + 1; }
    sim.events.length = 0; sim.hits.length = 0; if (t > N * 0.3 + 60) break;
  }
  console.log('v', v, Object.entries(s).sort().map(([k, n]) => k + ' ' + Math.round(n / N * 100) + '%').join('  '));
}
