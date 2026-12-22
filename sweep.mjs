import { Sim } from './src/physics.js';
import { MODELS } from './tools/load.mjs';
import { launchSpin } from './src/game.js';
// node sweep.mjs <model> <v0> <v1> <step> : raw launch-speed sweep (calibrates launch.vmin / vtop)
const [id, a, b, st] = [process.argv[2], +process.argv[3], +process.argv[4], +process.argv[5]];
const L = MODELS[id].layout(), N = 150;
for (let v = a; v <= b; v += st) {
  const sim = new Sim(L), lc = L.launch, s = {}; let t = 0, shots = 0, sx = 0, nx = 0; const dt = 1 / 720, seen = new Set();
  while (shots < N || sim.n > 0 || sim.pending.length) {
    if (shots < N && t > shots * 0.3) { sim.spawn(lc.x, lc.y, lc.dirx * v, lc.diry * v, launchSpin(L, v)); shots++; }
    sim.step(dt); t += dt;
    for (const e of sim.events) { const k = e.t === 'out' ? 'out' : e.id; s[k] = (s[k] || 0) + 1; if (e.t === 'out') { sx += e.x; nx++; } }
    sim.events.length = 0; sim.hits.length = 0; if (t > N * 0.3 + 60) break;
  }
  console.log('v', v, Object.entries(s).sort().map(([k, n]) => k + ' ' + Math.round(n / N * 100) + '%').join('  '));
}
