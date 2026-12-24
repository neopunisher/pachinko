import { Sim } from './src/physics.js';
import { MODELS } from './tools/load.mjs';
const L = MODELS[process.argv[2]].layout(); const sim = new Sim(L); const lc = L.launch;
const v = lc.vmin + (lc.vmax - lc.vmin) * (+process.argv[3]);
sim.spawn(lc.x, lc.y, lc.dirx * v, lc.diry * v);
for (let i = 0; i < 6000 && sim.n; i++) { sim.step(1/600); if (i % 60 == 0) console.log((i/600).toFixed(2), sim.x[0].toFixed(2), sim.y[0].toFixed(2), sim.vx[0].toFixed(0), sim.vy[0].toFixed(0)); }
console.log(sim.events);
