import { Sim } from './src/physics.js';
import { MODELS } from './tools/load.mjs';
const L = MODELS.classic.layout(); const sim = new Sim(L); const lc = L.launch;
console.log(lc, L.segs.length);
sim.spawn(lc.x, lc.y, lc.dirx*300, lc.diry*300);
for (let i = 0; i < 60; i++) { sim.step(1/600); if(i%3==0) console.log(i, sim.x[0].toFixed(2), sim.y[0].toFixed(2), sim.vx[0].toFixed(0), sim.vy[0].toFixed(0), Math.hypot(sim.x[0],sim.y[0]-2.5).toFixed(2)); }
